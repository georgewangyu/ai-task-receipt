import assert from "node:assert/strict";
import test from "node:test";
import { buildInvocation, redact, runProcess } from "../src/providers.js";

test("Codex defaults to a read-only ephemeral run", () => {
  const invocation = buildInvocation("codex", { cwd: "/tmp/repo", task: "inspect", allowWrite: false });
  assert.equal(invocation.command, "codex");
  assert.deepEqual(invocation.args, [
    "exec", "--json", "--ephemeral", "--color", "never", "--sandbox", "read-only", "-C", "/tmp/repo", "-",
  ]);
  assert.equal(invocation.input, "inspect");
});

test("Codex accepts an explicit model without putting the task on argv", () => {
  const invocation = buildInvocation("codex", {
    cwd: "/tmp/repo",
    task: "private task",
    allowWrite: false,
    model: "gpt-5.6-luna",
  });
  assert.deepEqual(invocation.args.slice(-3), ["--model", "gpt-5.6-luna", "-"]);
  assert.equal(invocation.input, "private task");
  assert.doesNotMatch(invocation.args.join(" "), /private task/);
});

test("Provider command paths can be overridden without changing adapters", () => {
  const invocation = buildInvocation("codex", {
    cwd: "/tmp/repo",
    task: "inspect",
    allowWrite: false,
    env: { AI_RECEIPT_CODEX_BIN: "/custom/codex" },
  });
  assert.equal(invocation.command, "/custom/codex");
});

test("Claude requires explicit write permission", () => {
  const readOnly = buildInvocation("claude", { cwd: "/tmp/repo", task: "inspect", allowWrite: false });
  const writable = buildInvocation("claude", { cwd: "/tmp/repo", task: "fix", allowWrite: true });
  assert.equal(readOnly.args.at(-1), "plan");
  assert.equal(writable.args.at(-1), "acceptEdits");
});

test("Gemini keeps the task off argv and uses plan mode", () => {
  const invocation = buildInvocation("gemini", { cwd: "/tmp/repo", task: "inspect", allowWrite: false });
  assert.deepEqual(invocation.args, ["--prompt", "", "--output-format", "json", "--approval-mode", "plan"]);
  assert.equal(invocation.input, "inspect");
});

test("Receipt output redacts common credential shapes", () => {
  const source = "Authorization: Bearer secret.token.value API_KEY=sk-abcdefghijklmnop XAI=xai-abcdefghijklmnop";
  const result = redact(source);
  assert.doesNotMatch(result, /secret\.token|sk-abcdefghijklmnop|xai-abcdefghijklmnop/);
  assert.match(result, /REDACTED/);
});

test("Subprocess capture is bounded", async () => {
  const result = await runProcess(process.execPath, ["-e", "process.stdout.write('x'.repeat(250000))"], {
    cwd: process.cwd(),
    env: process.env,
    timeoutMs: 5_000,
  });
  assert.equal(result.exitCode, 0);
  assert.match(result.stdout, /TRUNCATED 50000 BYTES/);
  assert.ok(result.stdout.length < 201_000);
});

test("Timed-out subprocesses are terminated", async () => {
  const result = await runProcess(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
    cwd: process.cwd(),
    env: process.env,
    timeoutMs: 50,
  });
  assert.equal(result.timedOut, true);
  assert.notEqual(result.signal, null);
});
