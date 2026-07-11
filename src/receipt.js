import { mkdir, rename, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { runProcess, redact } from "./providers.js";

export async function runVerification(command, cwd, timeoutMs) {
  if (!command) return null;
  const started = performance.now();
  const result = await runProcess(process.env.SHELL || "/bin/sh", ["-lc", command], {
    cwd,
    env: process.env,
    timeoutMs,
  });
  return {
    command,
    durationMs: Math.round(performance.now() - started),
    exitCode: result.exitCode,
    signal: result.signal,
    timedOut: result.timedOut,
    stdout: redact(result.stdout),
    stderr: redact(result.stderr),
  };
}

export function createReceipt({ task, cwd, runs, verification }) {
  const successful = runs.filter((run) => run.exitCode === 0 && !run.timedOut).length;
  return {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    task,
    workspace: path.basename(cwd),
    taskSha256: sha256(task),
    summary: {
      providersRequested: runs.length,
      providersSuccessful: successful,
      verificationPassed: verification ? verification.exitCode === 0 && !verification.timedOut : null,
    },
    runs,
    verification,
  };
}

export async function writeReceipt(receipt, outputBase) {
  const base = path.resolve(outputBase);
  await mkdir(path.dirname(base), { recursive: true });
  const jsonPath = `${base}.json`;
  const markdownPath = `${base}.md`;
  const nonce = randomUUID();
  const jsonTemp = `${jsonPath}.${nonce}.tmp`;
  const markdownTemp = `${markdownPath}.${nonce}.tmp`;
  await writeFile(jsonTemp, `${JSON.stringify(receipt, null, 2)}\n`, "utf8");
  await writeFile(markdownTemp, toMarkdown(receipt), "utf8");
  await rename(jsonTemp, jsonPath);
  await rename(markdownTemp, markdownPath);
  return { jsonPath, markdownPath };
}

function sha256(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

export function toMarkdown(receipt) {
  const rows = receipt.runs.map((run) => {
    const status = run.exitCode === 0 && !run.timedOut ? "exit 0" : "failed";
    const firstOutput = run.firstOutputMs === null || run.firstOutputMs === undefined
      ? "unavailable"
      : `${(run.firstOutputMs / 1000).toFixed(1)}s`;
    const usage = run.usage ? `\`${JSON.stringify(run.usage)}\`` : "unavailable";
    return `| ${run.provider} | ${run.model || "default"} | ${status} | ${firstOutput} | ${(run.durationMs / 1000).toFixed(1)}s | ${run.mode} | ${usage} |`;
  }).join("\n");

  const details = receipt.runs.map((run) => `
## ${run.provider}

- Exit: ${run.exitCode}${run.timedOut ? " (timed out)" : ""}
- Model: ${run.model || "default"}
- First output: ${run.firstOutputMs === null ? "unavailable" : `${(run.firstOutputMs / 1000).toFixed(1)}s`}
- Duration: ${(run.durationMs / 1000).toFixed(1)}s
- Mode: ${run.mode}

### Result

\`\`\`text
${fenceSafe(run.resultText)}
\`\`\`

### Errors

\`\`\`text
${fenceSafe(run.stderr)}
\`\`\`
`).join("\n");

  const verification = receipt.verification ? `
## Verification

- Command: \`${receipt.verification.command.replaceAll("`", "\\`")}\`
- Exit: ${receipt.verification.exitCode}${receipt.verification.timedOut ? " (timed out)" : ""}
- Duration: ${(receipt.verification.durationMs / 1000).toFixed(1)}s

\`\`\`text
${fenceSafe(receipt.verification.stdout || receipt.verification.stderr)}
\`\`\`
` : "";

  return `# AI Task Receipt

Created: ${receipt.createdAt}

## Task

${receipt.task}

## Comparison

| Provider | Model | Status | First output | Duration | Mode | Usage |
| --- | --- | --- | ---: | ---: | --- | --- |
${rows}
${details}
${verification}`;
}

function fenceSafe(value) {
  return String(value || "(none)").replaceAll("```", "` ` `");
}
