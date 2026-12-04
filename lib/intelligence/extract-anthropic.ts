import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

import {
  extractionSchemaFor,
  type ExtractionModel,
  type ModelUsage,
} from "./extract";

/** USD per million tokens (input, output), standard rates for prompts under 100K tokens. */
const PRICES_PER_MTOK: Record<string, readonly [number, number]> = {
  "claude-opus-5-5": [4, 20],
  "claude-sonnet-5-5": [2, 10],
  "claude-haiku-5-5": [0.1, 0.5],
};

export const DEFAULT_EXTRACTION_MODEL = "claude-opus-5-5";

export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number | null {
  const price = PRICES_PER_MTOK[model];
  if (!price) return null;
  return (inputTokens * price[0] + outputTokens * price[1]) / 1_000_000;
}

/**
 * Reads the model id from EXTRACTION_MODEL (default claude-opus-5-5).
 * Credentials come from the SDK's normal resolution (ANTHROPIC_API_KEY or an
 * `ant auth login` profile); this file never reads or prints a key.
 */
export function createAnthropicModel(
  modelId: string = process.env.EXTRACTION_MODEL || DEFAULT_EXTRACTION_MODEL,
): { model: ExtractionModel; modelId: string } {
  const client = new Anthropic();
  const model: ExtractionModel = async (request) => {
    const response = await client.messages.parse({
      model: modelId,
      // Thinking tokens count toward max_tokens on this model family.
      max_tokens: 4000,
      system: request.system,
      messages: [{ role: "user", content: request.user }],
      output_config: {
        effort: "low",
        format: zodOutputFormat(extractionSchemaFor(request.sourceKind)),
      },
    });
    if (response.stop_reason === "refusal")
      throw new Error("The model declined this listing.");
    const usage: ModelUsage = {
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
      costUsd: estimateCostUsd(
        modelId,
        response.usage.input_tokens,
        response.usage.output_tokens,
      ),
    };
    return { output: response.parsed_output, usage, model: modelId };
  };
  return { model, modelId };
}
