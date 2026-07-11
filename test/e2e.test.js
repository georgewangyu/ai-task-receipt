import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("CLI writes JSON and Markdown receipts using a mock provider", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ai-receipt-test-"));
  const bin = path.join(root, "bin");
  const command = path.join(bin, "codex");
  await import("node:fs/promises").then(({ mkdir }) => mkdir(bin));
  await writeFile(command, `#!/bin/sh
if [ "$1" = "--version" ]; then
  echo "mock-codex 1.0"
  exit 0
fi
cat >/dev/null
printf '%s\\n' '{"type":"item.completed","item":{"type":"agent_message","text":"mock result"}}'
printf '%s\\n' '{"type":"turn.completed","usage":{"input_tokens":10,"output_tokens":4}}'
`, "utf8");
  await chmod(command, 0o755);

  const output = path.join(root, "receipt");
  const cli = path.resolve("src/cli.js");
  const result = spawnSync(process.execPath, [
    cli,
    "run",
    "--provider",
    "codex",
    "--task",
    "Inspect safely",
    "--cwd",
    root,
    "--verify",
    `${process.execPath} -e "process.exit(0)"`,
    "--output",
    output,
  ], {
    cwd: path.resolve("."),
    encoding: "utf8",
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
  });

  assert.equal(result.status, 0, result.stderr);
  const receipt = JSON.parse(await readFile(`${output}.json`, "utf8"));
  const markdown = await readFile(`${output}.md`, "utf8");
  assert.equal(receipt.runs[0].resultText, "mock result");
  assert.deepEqual(receipt.runs[0].usage, { input_tokens: 10, output_tokens: 4 });
  assert.equal(receipt.summary.verificationPassed, true);
  assert.match(markdown, /mock result/);

  await rm(root, { recursive: true, force: true });
});
