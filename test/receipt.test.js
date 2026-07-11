import assert from "node:assert/strict";
import test from "node:test";
import { createReceipt, toMarkdown } from "../src/receipt.js";

test("A receipt summarizes provider and verification outcomes", () => {
  const receipt = createReceipt({
    task: "Inspect the project",
    cwd: "/tmp/project",
    runs: [
      { provider: "codex", model: "gpt-test", exitCode: 0, timedOut: false, firstOutputMs: 400, durationMs: 1200, mode: "read-only", usage: null, resultText: "ok", stderr: "" },
      { provider: "claude", model: null, exitCode: 1, timedOut: false, firstOutputMs: 300, durationMs: 900, mode: "read-only", usage: null, resultText: "", stderr: "failed" },
    ],
    verification: { command: "npm test", exitCode: 0, timedOut: false, durationMs: 500, stdout: "pass", stderr: "" },
  });

  assert.deepEqual(receipt.summary, {
    providersRequested: 2,
    providersSuccessful: 1,
    verificationPassed: true,
  });
  const markdown = toMarkdown(receipt);
  assert.match(markdown, /\| codex \| gpt-test \| exit 0 \|/);
  assert.match(markdown, /\| claude \| default \| failed \|/);
  assert.match(markdown, /npm test/);
});

test("A receipt never reports missing first output as zero latency", () => {
  const receipt = createReceipt({
    task: "No output",
    cwd: "/tmp/project",
    runs: [
      { provider: "codex", model: null, exitCode: 1, timedOut: false, firstOutputMs: null, durationMs: 50, mode: "read-only", usage: null, resultText: "", stderr: "" },
    ],
    verification: null,
  });
  const markdown = toMarkdown(receipt);
  assert.match(markdown, /\| unavailable \|/);
  assert.doesNotMatch(markdown, /\| 0\.0s \| 0\.1s/);
});
