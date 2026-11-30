"use client";

import { useActionState, useId, useState } from "react";

import {
  APPLICATION_STATUSES,
  BOROUGHS,
  CATEGORIES,
  COSTS,
  DEADLINE_TYPES,
  DELIVERY_FORMATS,
  STAGES,
} from "@/lib/seed/types";
import type { Entry } from "@/lib/db/schema";
import {
  emptyEntryFormValues,
  entryToFormValues,
  validateEntryForm,
  type EntryFormField,
  type EntryFormValues,
  type FieldErrors,
} from "@/lib/admin/entry-form";
import type { EntryFormState } from "@/app/admin/entries/actions";

/**
 * Curator Admin Entry form — a single Client Component used for BOTH create and
 * edit (Task 17.1, Requirements 6.2/6.3/6.6/6.7/6.8).
 *
 * Validation strategy (Property 5): on submit the form runs the SAME validator
 * the Server Action runs — `validateEntryForm` → `validateSeedRecord` — against
 * a candidate built from current form state. If the client validation fails,
 * the submit is blocked, inline field errors render, and NO input is cleared
 * (including entered tags). If it passes, the native form submission proceeds
 * to the bound Server Action, which re-validates authoritatively server-side
 * before any DB write. Server-side errors come back through `useActionState`
 * and merge into the same inline error slots.
 *
 * Accessibility: every control has a `<label>`, each error is associated with
 * its control via `aria-describedby` and flagged with `aria-invalid`, the error
 * summary is an `aria-live` region, and the tag input is fully keyboard
 * operable (type + Enter to add, Backspace/× to remove).
 */

type EntryFormAction = (
  state: EntryFormState,
  formData: FormData,
) => Promise<EntryFormState>;

export interface EntryFormProps {
  /** The Server Action to submit to (create or pre-bound update). */
  action: EntryFormAction;
  /** When present, the form starts in edit mode prefilled from this entry. */
  initialEntry?: Entry;
}

export function EntryForm({ action, initialEntry }: EntryFormProps) {
  const [state, formAction] = useActionState<EntryFormState, FormData>(action, {
    ok: "idle",
  });

  // Controlled form state so a failed submit preserves every input (6.7).
  const [values, setValues] = useState<EntryFormValues>(() =>
    initialEntry ? entryToFormValues(initialEntry) : emptyEntryFormValues(),
  );

  // Client-side field errors computed on submit; merged with server errors.
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});

  // Server-returned structured errors (if the action rejected the payload).
  const serverErrors: FieldErrors =
    state.ok === false && state.reason === "validation" ? state.errors : {};

  const unauthorized = state.ok === false && state.reason === "unauthorized";
  const notFound = state.ok === false && state.reason === "not_found";
  const succeeded = state.ok === true;

  const errors: FieldErrors = { ...serverErrors, ...clientErrors };

  const formId = useId();
  const fieldId = (field: EntryFormField) => `${formId}-${field}`;
  const errorId = (field: EntryFormField) => `${formId}-${field}-error`;

  function set<K extends keyof EntryFormValues>(
    key: K,
    value: EntryFormValues[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  // Run the shared validator before letting the native submission reach the
  // Server Action. On failure, prevent submission and show inline errors
  // without clearing input.
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const result = validateEntryForm(values);
    if (!result.ok) {
      event.preventDefault();
      setClientErrors(result.errors);
      return;
    }
    setClientErrors({});
    // Let the native form submission proceed to the Server Action.
  }

  function toggleStage(stage: string, checked: boolean) {
    setValues((prev) => ({
      ...prev,
      stageEligibility: checked
        ? [...prev.stageEligibility, stage]
        : prev.stageEligibility.filter((s) => s !== stage),
    }));
  }

  const errorEntries = Object.entries(errors) as [EntryFormField, string][];

  return (
    <form
      action={formAction}
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto max-w-2xl space-y-6 px-4 py-8"
    >
      <h1 className="text-2xl font-semibold text-gray-900">
        {initialEntry ? "Edit entry" : "New entry"}
      </h1>

      {/* Status / error summary — announced to screen readers. */}
      <div aria-live="polite">
        {succeeded ? (
          <p className="rounded-md bg-green-50 px-4 py-3 text-sm text-green-800">
            Saved.
          </p>
        ) : null}
        {unauthorized ? (
          <p
            role="alert"
            className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            You are not authorized to save entries.
          </p>
        ) : null}
        {notFound ? (
          <p
            role="alert"
            className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            That entry no longer exists.
          </p>
        ) : null}
        {errorEntries.length > 0 ? (
          <div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">
            <p className="font-medium">Please fix the following:</p>
            <ul className="mt-1 list-disc pl-5">
              {errorEntries.map(([field, message]) => (
                <li key={field}>{message}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <TextField
        id={fieldId("programName")}
        errorId={errorId("programName")}
        label="Program name"
        name="programName"
        value={values.programName}
        error={errors.programName}
        onChange={(v) => set("programName", v)}
        required
      />

      <TextField
        id={fieldId("organizationName")}
        errorId={errorId("organizationName")}
        label="Organization name"
        name="organizationName"
        value={values.organizationName}
        error={errors.organizationName}
        onChange={(v) => set("organizationName", v)}
        required
      />

      <TextAreaField
        id={fieldId("description")}
        errorId={errorId("description")}
        label="Description"
        name="description"
        value={values.description}
        error={errors.description}
        onChange={(v) => set("description", v)}
        required
      />

      <SelectField
        id={fieldId("category")}
        errorId={errorId("category")}
        label="Category"
        name="category"
        value={values.category}
        options={CATEGORIES}
        error={errors.category}
        onChange={(v) => set("category", v)}
        required
      />

      {/* Stage eligibility: a keyboard-operable checkbox group (non-empty). */}
      <fieldset
        className="space-y-2"
        aria-describedby={
          errors.stageEligibility ? errorId("stageEligibility") : undefined
        }
      >
        <legend className="block text-sm font-medium text-gray-900">
          Stage eligibility <span aria-hidden="true">*</span>
        </legend>
        <div className="space-y-1">
          {STAGES.map((stage) => {
            const checked = values.stageEligibility.includes(stage);
            const id = `${fieldId("stageEligibility")}-${stage}`;
            return (
              <label
                key={stage}
                htmlFor={id}
                className="flex items-center gap-2 text-sm"
              >
                <input
                  id={id}
                  type="checkbox"
                  name="stageEligibility"
                  value={stage}
                  checked={checked}
                  onChange={(e) => toggleStage(stage, e.target.checked)}
                  aria-invalid={errors.stageEligibility ? true : undefined}
                  className="h-4 w-4 focus-visible:ring-2 focus-visible:ring-blue-600"
                />
                {stage}
              </label>
            );
          })}
        </div>
        {errors.stageEligibility ? (
          <p id={errorId("stageEligibility")} className="text-sm text-red-700">
            {errors.stageEligibility}
          </p>
        ) : null}
      </fieldset>

      <SelectField
        id={fieldId("costClassification")}
        errorId={errorId("costClassification")}
        label="Cost classification"
        name="costClassification"
        value={values.costClassification}
        options={COSTS}
        error={errors.costClassification}
        onChange={(v) => set("costClassification", v)}
        required
      />

      <SelectField
        id={fieldId("borough")}
        errorId={errorId("borough")}
        label="Borough / service area"
        name="borough"
        value={values.borough}
        options={BOROUGHS}
        error={errors.borough}
        onChange={(v) => set("borough", v)}
        required
      />

      <TextField
        id={fieldId("neighborhood")}
        errorId={errorId("neighborhood")}
        label="Neighborhood (optional)"
        name="neighborhood"
        value={values.neighborhood}
        error={errors.neighborhood}
        onChange={(v) => set("neighborhood", v)}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          id={fieldId("latitude")}
          errorId={errorId("latitude")}
          label="Latitude (optional)"
          name="latitude"
          inputMode="decimal"
          value={values.latitude}
          error={errors.latitude}
          onChange={(v) => set("latitude", v)}
        />
        <TextField
          id={fieldId("longitude")}
          errorId={errorId("longitude")}
          label="Longitude (optional)"
          name="longitude"
          inputMode="decimal"
          value={values.longitude}
          error={errors.longitude}
          onChange={(v) => set("longitude", v)}
        />
      </div>

      <TextAreaField
        id={fieldId("eligibilityNotes")}
        errorId={errorId("eligibilityNotes")}
        label="Eligibility notes (optional, verbatim from source)"
        name="eligibilityNotes"
        value={values.eligibilityNotes}
        error={errors.eligibilityNotes}
        onChange={(v) => set("eligibilityNotes", v)}
      />

      <section className="space-y-5 rounded-lg border border-blue-200 bg-blue-50/50 p-5">
        <div>
          <h2 className="text-lg font-semibold text-gray-950">
            Application and commitment
          </h2>
          <p className="mt-1 text-sm text-gray-600">
            Use “Not confirmed” when the provider has not published a fact.
            Never infer a deadline, schedule, format, or payment amount.
          </p>
        </div>

        <SelectField
          id={fieldId("applicationStatus")}
          errorId={errorId("applicationStatus")}
          label="Application status"
          name="applicationStatus"
          value={values.applicationStatus}
          options={APPLICATION_STATUSES}
          error={errors.applicationStatus}
          onChange={(v) => set("applicationStatus", v)}
          required
        />

        <SelectField
          id={fieldId("deadlineType")}
          errorId={errorId("deadlineType")}
          label="Deadline status"
          name="deadlineType"
          value={values.deadlineType}
          options={DEADLINE_TYPES}
          error={errors.deadlineType}
          onChange={(v) => {
            set("deadlineType", v);
            if (v !== "Fixed date") set("applicationDeadline", "");
          }}
          required
        />

        {values.deadlineType === "Fixed date" ? (
          <TextField
            id={fieldId("applicationDeadline")}
            errorId={errorId("applicationDeadline")}
            label="Application deadline"
            name="applicationDeadline"
            type="date"
            value={values.applicationDeadline}
            error={errors.applicationDeadline}
            onChange={(v) => set("applicationDeadline", v)}
            required
          />
        ) : (
          <input type="hidden" name="applicationDeadline" value="" />
        )}

        <TextField
          id={fieldId("directNextStepUrl")}
          errorId={errorId("directNextStepUrl")}
          label="Direct application or enrollment URL (optional)"
          name="directNextStepUrl"
          type="url"
          value={values.directNextStepUrl}
          error={errors.directNextStepUrl}
          onChange={(v) => set("directNextStepUrl", v)}
        />

        <TextAreaField
          id={fieldId("scheduleSummary")}
          errorId={errorId("scheduleSummary")}
          label="Schedule or time commitment"
          name="scheduleSummary"
          value={values.scheduleSummary}
          error={errors.scheduleSummary}
          onChange={(v) => set("scheduleSummary", v)}
          required
        />

        <SelectField
          id={fieldId("deliveryFormat")}
          errorId={errorId("deliveryFormat")}
          label="Delivery format"
          name="deliveryFormat"
          value={values.deliveryFormat}
          options={DELIVERY_FORMATS}
          error={errors.deliveryFormat}
          onChange={(v) => set("deliveryFormat", v)}
          required
        />

        <TextField
          id={fieldId("compensationSummary")}
          errorId={errorId("compensationSummary")}
          label="Pay or stipend"
          name="compensationSummary"
          value={values.compensationSummary}
          error={errors.compensationSummary}
          onChange={(v) => set("compensationSummary", v)}
          required
        />
      </section>

      <TagsField
        id={fieldId("tags")}
        errorId={errorId("tags")}
        tags={values.tags}
        error={errors.tags}
        onChange={(next) => set("tags", next)}
      />

      <TextField
        id={fieldId("websiteUrl")}
        errorId={errorId("websiteUrl")}
        label="Website URL"
        name="websiteUrl"
        type="url"
        value={values.websiteUrl}
        error={errors.websiteUrl}
        onChange={(v) => set("websiteUrl", v)}
        required
      />

      <TextField
        id={fieldId("sourceOrgName")}
        errorId={errorId("sourceOrgName")}
        label="Source organization name"
        name="sourceOrgName"
        value={values.sourceOrgName}
        error={errors.sourceOrgName}
        onChange={(v) => set("sourceOrgName", v)}
        required
      />

      <TextField
        id={fieldId("sourceUrl")}
        errorId={errorId("sourceUrl")}
        label="Source URL"
        name="sourceUrl"
        type="url"
        value={values.sourceUrl}
        error={errors.sourceUrl}
        onChange={(v) => set("sourceUrl", v)}
        required
      />

      <TextField
        id={fieldId("lastVerifiedAt")}
        errorId={errorId("lastVerifiedAt")}
        label="Last verified date"
        name="lastVerifiedAt"
        type="date"
        value={values.lastVerifiedAt}
        error={errors.lastVerifiedAt}
        onChange={(v) => set("lastVerifiedAt", v)}
        required
      />

      <div className="flex gap-3">
        <button
          type="submit"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          {initialEntry ? "Save changes" : "Create entry"}
        </button>
      </div>
    </form>
  );
}

// --- Field primitives --------------------------------------------------------

interface TextFieldProps {
  id: string;
  errorId: string;
  label: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: "text" | "url" | "date";
  inputMode?: "decimal";
}

function TextField({
  id,
  errorId,
  label,
  name,
  value,
  error,
  onChange,
  required,
  type = "text",
  inputMode,
}: TextFieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-gray-900">
        {label} {required ? <span aria-hidden="true">*</span> : null}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      />
      {error ? (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface TextAreaFieldProps {
  id: string;
  errorId: string;
  label: string;
  name: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  required?: boolean;
}

function TextAreaField({
  id,
  errorId,
  label,
  name,
  value,
  error,
  onChange,
  required,
}: TextAreaFieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-gray-900">
        {label} {required ? <span aria-hidden="true">*</span> : null}
      </label>
      <textarea
        id={id}
        name={name}
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      />
      {error ? (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface SelectFieldProps {
  id: string;
  errorId: string;
  label: string;
  name: string;
  value: string;
  options: readonly string[];
  error?: string;
  onChange: (value: string) => void;
  required?: boolean;
}

function SelectField({
  id,
  errorId,
  label,
  name,
  value,
  options,
  error,
  onChange,
  required,
}: SelectFieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-gray-900">
        {label} {required ? <span aria-hidden="true">*</span> : null}
      </label>
      <select
        id={id}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
      >
        <option value="">Select…</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      {error ? (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface TagsFieldProps {
  id: string;
  errorId: string;
  tags: string[];
  error?: string;
  onChange: (tags: string[]) => void;
}

/**
 * Editable tag chips. Type a tag and press Enter (or comma) to add it; click
 * the × or press Backspace in an empty input to remove the last tag. Each tag
 * is emitted as a hidden `tags` input so the multi-value field reaches the
 * Server Action via `formData.getAll("tags")`.
 */
function TagsField({ id, errorId, tags, error, onChange }: TagsFieldProps) {
  const [draft, setDraft] = useState("");

  function addDraft() {
    if (draft.trim().length === 0) {
      return;
    }
    if (!tags.includes(draft)) {
      onChange([...tags, draft]);
    }
    setDraft("");
  }

  function removeAt(index: number) {
    onChange(tags.filter((_, i) => i !== index));
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addDraft();
    } else if (
      event.key === "Backspace" &&
      draft.length === 0 &&
      tags.length > 0
    ) {
      event.preventDefault();
      removeAt(tags.length - 1);
    }
  }

  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-gray-900">
        Tags (optional)
      </label>
      {/* Hidden inputs carry the current tags into the native form submission. */}
      {tags.map((tag) => (
        <input key={tag} type="hidden" name="tags" value={tag} />
      ))}
      <ul className="flex flex-wrap gap-2" aria-label="Current tags">
        {tags.map((tag, index) => (
          <li
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-800"
          >
            {tag}
            <button
              type="button"
              onClick={() => removeAt(index)}
              aria-label={`Remove tag ${tag}`}
              className="rounded-full px-1 text-gray-500 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder="Add a tag and press Enter"
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        />
        <button
          type="button"
          onClick={addDraft}
          className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          Add
        </button>
      </div>
      {error ? (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
