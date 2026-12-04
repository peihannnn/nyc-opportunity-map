import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { resolve } from "node:path";

import {
  EvalCaseSchema,
  LabelSchema,
  validateLabel,
  type EvalCase,
  type Label,
} from "../../lib/intelligence/eval";
import { SOURCE_SPECS } from "../../lib/intelligence/extract";

/**
 * Local labeling page for the eval's minimum set.
 *
 *   npm run eval:label      then open http://localhost:4321
 *
 * Shows a posting's text next to the four public fields and saves labels into
 * evals/cases/<id>.json. It never calls a model and never suggests a value:
 * the person labeling decides every answer. Listens on 127.0.0.1 only.
 */

const PORT = Number(process.env.LABEL_PORT ?? 4321);
const casesDir = resolve(process.cwd(), "evals/cases");

/** The fields shown on public listings (see evals/LABELING_GUIDE.md). */
const MINIMUM_SET = [
  "residency_required",
  "education_requirement",
  "minimum_age",
  "documents_or_materials",
] as const;

function caseIds(): string[] {
  return readdirSync(casesDir)
    .filter((f) => f.startsWith("jobs-nyc-") && f.endsWith(".json"))
    .map((f) => f.slice(0, -".json".length))
    .sort();
}

function readCase(id: string): EvalCase {
  const raw = JSON.parse(readFileSync(resolve(casesDir, `${id}.json`), "utf8"));
  return EvalCaseSchema.parse(raw);
}

function labeledCount(evalCase: EvalCase): number {
  return MINIMUM_SET.filter(
    (f) => (evalCase.labels[f]?.status ?? "unlabeled") !== "unlabeled",
  ).length;
}

async function readBody(req: IncomingMessage): Promise<string> {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 100_000) throw new Error("Request too large.");
  }
  return body;
}

const server = createServer(async (req, res) => {
  const send = (status: number, type: string, body: string) => {
    res.writeHead(status, {
      "content-type": type,
      "cache-control": "no-store",
    });
    res.end(body);
  };
  const json = (status: number, data: unknown) =>
    send(status, "application/json", JSON.stringify(data));

  try {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (req.method === "GET" && url.pathname === "/")
      return send(200, "text/html; charset=utf-8", PAGE);

    if (req.method === "GET" && url.pathname === "/api/cases")
      return json(
        200,
        caseIds().map((id) => ({
          caseId: id,
          labeled: labeledCount(readCase(id)),
          total: MINIMUM_SET.length,
        })),
      );

    const match = url.pathname.match(/^\/api\/case\/([a-z0-9-]+)$/);
    // Only ids of files that exist are accepted, so no path can be injected.
    if (!match || !caseIds().includes(match[1] as string))
      return json(404, { error: "Not found." });
    const id = match[1] as string;

    if (req.method === "GET") {
      const evalCase = readCase(id);
      return json(200, {
        caseId: id,
        inputs: evalCase.inputs,
        fields: MINIMUM_SET.map((name) => ({
          name,
          kind: SOURCE_SPECS["jobs-nyc"].fields[name]?.kind,
          label: evalCase.labels[name] ?? { status: "unlabeled" },
        })),
      });
    }

    if (req.method === "POST") {
      const submitted = JSON.parse(await readBody(req)) as Record<
        string,
        unknown
      >;
      const evalCase = readCase(id);
      const errors: string[] = [];
      for (const name of MINIMUM_SET) {
        if (!(name in submitted)) continue;
        const parsed = LabelSchema.safeParse(submitted[name]);
        if (!parsed.success) {
          errors.push(`${name}: incomplete label`);
          continue;
        }
        const label: Label = parsed.data;
        const problem = validateLabel(evalCase, name, label);
        if (problem) errors.push(problem);
        else evalCase.labels[name] = label;
      }
      if (errors.length) return json(400, { errors });
      writeFileSync(
        resolve(casesDir, `${id}.json`),
        `${JSON.stringify(evalCase, null, 2)}\n`,
      );
      return json(200, { saved: true, labeled: labeledCount(evalCase) });
    }
    return json(405, { error: "Method not allowed." });
  } catch (error) {
    return json(500, {
      error: error instanceof Error ? error.message : "Unexpected error.",
    });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Labeling page: http://localhost:${PORT}  (Ctrl+C to stop)`);
});

const PAGE = /* html */ `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Eval labeling</title>
<style>
  :root { font-family: system-ui, sans-serif; color: #0f172a; }
  body { margin: 0; display: grid; grid-template-columns: 220px 1fr 420px; height: 100vh; }
  nav, main, aside { overflow-y: auto; padding: 16px; }
  nav { border-right: 1px solid #e2e8f0; background: #f8fafc; }
  aside { border-left: 1px solid #e2e8f0; background: #f8fafc; }
  nav button { display: flex; justify-content: space-between; width: 100%; padding: 8px; margin: 2px 0;
    border: 1px solid transparent; border-radius: 6px; background: none; cursor: pointer; font: inherit; text-align: left; }
  nav button[aria-current="true"] { border-color: #1d4ed8; background: #eff6ff; }
  nav .done { color: #15803d; font-weight: 600; }
  h1 { font-size: 18px; margin: 0 0 4px; } h2 { font-size: 14px; margin: 18px 0 6px; color: #475569; text-transform: uppercase; letter-spacing: .04em; }
  .src { white-space: pre-wrap; line-height: 1.55; font-size: 15px; }
  mark { background: #fde68a; }
  fieldset { border: 1px solid #cbd5e1; border-radius: 8px; margin: 0 0 12px; padding: 10px 12px; background: #fff; }
  legend { font-weight: 600; padding: 0 4px; }
  .hint { font-size: 12px; color: #475569; margin: 2px 0 6px; }
  label { display: block; font-size: 14px; margin: 4px 0; }
  input[type=text], input[type=number], select, textarea { width: 100%; box-sizing: border-box; padding: 6px; font: inherit; border: 1px solid #94a3b8; border-radius: 6px; }
  textarea { min-height: 54px; }
  .row { display: flex; gap: 12px; flex-wrap: wrap; }
  .stated { margin-top: 6px; }
  button.act { padding: 8px 12px; border-radius: 6px; border: 1px solid #1d4ed8; background: #1d4ed8; color: #fff; font: inherit; cursor: pointer; }
  button.sec { background: #fff; color: #1d4ed8; padding: 4px 8px; font-size: 13px; margin-top: 4px; }
  :focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }
  #status { margin-top: 8px; font-size: 14px; }
  #status.err { color: #b91c1c; } #status.ok { color: #15803d; }
</style>
</head>
<body>
<nav aria-label="Cases"><h1>Cases</h1><p class="hint">15 Jobs NYC postings, 4 fields each.</p><div id="list"></div></nav>
<main><h1 id="title">Choose a case</h1><p class="hint">Select words in the posting, then press "Use selected text" under a field. Highlighted text is a saved quote.</p><div id="source"></div></main>
<aside aria-label="Labels"><h1>Labels</h1>
  <p class="hint">Rules: "preferred" is not required. Conditional residency ("within 90 days") is "yes". When unsure, choose Not stated. Full rules: evals/LABELING_GUIDE.md.</p>
  <form id="form"></form>
  <button class="act" type="submit" form="form">Save labels</button>
  <div id="status" role="status" aria-live="polite"></div>
</aside>
<script>
const NAMES = {
  residency_required: "NYC residency required",
  education_requirement: "Education requirement",
  minimum_age: "Minimum age",
  documents_or_materials: "Documents to submit",
};
let current = null, fields = [], inputs = {};

async function loadList() {
  const cases = await (await fetch("/api/cases")).json();
  const list = document.getElementById("list");
  list.replaceChildren(...cases.map(c => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-current", String(c.caseId === current));
    const name = document.createElement("span"); name.textContent = c.caseId.replace("jobs-nyc-", "");
    const count = document.createElement("span"); count.textContent = c.labeled + "/" + c.total;
    if (c.labeled === c.total) count.className = "done";
    b.append(name, count);
    b.onclick = () => openCase(c.caseId);
    return b;
  }));
}

function renderSource() {
  const quotes = fields.map(f => f.label.status === "stated" ? f.label.evidence_quote : null).filter(Boolean);
  const box = document.getElementById("source");
  box.replaceChildren();
  for (const [key, text] of Object.entries(inputs)) {
    const h = document.createElement("h2"); h.textContent = key.replaceAll("_", " ");
    const p = document.createElement("div"); p.className = "src";
    // Highlight exact saved quotes; everything is inserted as text, never HTML.
    let parts = [text];
    for (const q of quotes) {
      parts = parts.flatMap(part => {
        if (typeof part !== "string") return [part];
        const i = part.indexOf(q);
        if (i < 0) return [part];
        const m = document.createElement("mark"); m.textContent = q;
        return [part.slice(0, i), m, part.slice(i + q.length)];
      });
    }
    p.append(...parts.map(x => typeof x === "string" ? document.createTextNode(x) : x));
    box.append(h, p);
  }
}

function field(f) {
  const fs = document.createElement("fieldset");
  const lg = document.createElement("legend"); lg.textContent = NAMES[f.name]; fs.append(lg);
  const id = f.name;
  const row = document.createElement("div"); row.className = "row";
  for (const [val, text] of [["unlabeled", "Not labeled yet"], ["absent", "Not stated"], ["stated", "Stated"]]) {
    const l = document.createElement("label");
    const r = document.createElement("input");
    r.type = "radio"; r.name = id + "-status"; r.value = val; r.checked = f.label.status === val;
    r.onchange = () => { stated.hidden = val !== "stated"; };
    l.append(r, " " + text); row.append(l);
  }
  fs.append(row);
  const stated = document.createElement("div"); stated.className = "stated"; stated.hidden = f.label.status !== "stated";
  const vl = document.createElement("label"); vl.textContent = "Value"; vl.htmlFor = id + "-value";
  let v;
  if (f.kind === "yesno") {
    v = document.createElement("select");
    for (const o of ["", "yes", "no"]) { const op = document.createElement("option"); op.value = o; op.textContent = o || "Choose"; v.append(op); }
  } else if (f.kind === "age") {
    v = document.createElement("input"); v.type = "number"; v.min = "14"; v.max = "30"; v.step = "1";
  } else { v = document.createElement("input"); v.type = "text"; v.placeholder = "Short phrase"; }
  v.id = id + "-value";
  if (f.label.status === "stated") v.value = String(f.label.value);
  const ql = document.createElement("label"); ql.textContent = "Exact quote from the posting"; ql.htmlFor = id + "-quote";
  const q = document.createElement("textarea"); q.id = id + "-quote";
  if (f.label.status === "stated") q.value = f.label.evidence_quote;
  const use = document.createElement("button"); use.type = "button"; use.className = "act sec"; use.textContent = "Use selected text";
  // Read the selection on mousedown, before the click can clear it.
  let picked = "";
  use.onmousedown = () => { picked = String(window.getSelection() || "").trim(); };
  use.onclick = () => {
    const s = picked || String(window.getSelection() || "").trim();
    if (s) q.value = s; else setStatus("Select some text in the posting first.", true);
  };
  stated.append(vl, v, ql, q, use);
  fs.append(stated);
  fs.read = () => {
    const status = fs.querySelector("input[type=radio]:checked")?.value || "unlabeled";
    if (status !== "stated") return { status };
    const raw = v.value.trim();
    return { status, value: f.kind === "age" ? (raw === "" ? NaN : Number(raw)) : raw, evidence_quote: q.value.trim() };
  };
  return fs;
}

function setStatus(text, isError) {
  const s = document.getElementById("status");
  s.textContent = text; s.className = isError ? "err" : "ok";
}

async function openCase(id) {
  const data = await (await fetch("/api/case/" + id)).json();
  current = id; fields = data.fields; inputs = data.inputs;
  document.getElementById("title").textContent = "Posting " + id.replace("jobs-nyc-", "");
  const form = document.getElementById("form");
  form.replaceChildren(...fields.map(field));
  renderSource(); setStatus("", false); loadList();
}

document.getElementById("form").onsubmit = async (e) => {
  e.preventDefault();
  if (!current) return;
  const body = {};
  for (const fs of document.querySelectorAll("#form fieldset"))
    body[fields[[...fs.parentNode.children].indexOf(fs)].name] = fs.read();
  const res = await fetch("/api/case/" + current, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const out = await res.json();
  if (!res.ok) return setStatus("Not saved: " + (out.errors || [out.error]).join("; "), true);
  fields = fields.map(f => ({ ...f, label: body[f.name] }));
  renderSource(); loadList();
  setStatus("Saved. " + out.labeled + " of 4 fields labeled.", false);
};

loadList();
</script>
</body>
</html>`;
