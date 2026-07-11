#!/usr/bin/env node

import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { inspectProvider, providerNames, runProvider } from "./providers.js";
import { createReceipt, runVerification, writeReceipt } from "./receipt.js";

async function main() {
  const [command = "help", ...argv] = process.argv.slice(2);
  if (command === "providers") return listProviders(argv);
  if (command === "run") return run(argv);
  if (["help", "--help", "-h"].includes(command)) return usage();
  throw new Error(`Unknown command: ${command}`);
}

function listProviders(argv) {
  for (const token of argv) {
    if (token !== "--json") throw new Error(`Unknown providers option: ${token}`);
  }
  const rows = providerNames().map((name) => inspectProvider(name));
  if (argv.includes("--json")) {
    console.log(JSON.stringify(rows, null, 2));
    return;
  }
  for (const row of rows) {
    console.log(`${row.available ? "✓" : "✗"} ${row.name}: ${row.version || row.error}`);
  }
}

async function run(argv) {
  const options = parseArgs(argv);
  const cwd = path.resolve(options.cwd || process.cwd());
  const providers = (options.providers || options.provider || "codex").split(",").map((item) => item.trim()).filter(Boolean);
  const models = (options.models || options.model || "").split(",").map((item) => item.trim()).filter(Boolean);
  if (options.task && options.taskFile) throw new Error("Use either --task or --task-file, not both.");
  if (options.provider && options.providers) throw new Error("Use either --provider or --providers, not both.");
  if (options.model && options.models) throw new Error("Use either --model or --models, not both.");
  if (models.length && providers.length !== 1) throw new Error("Model comparisons require exactly one provider.");
  const task = options.taskFile ? await readFile(path.resolve(options.taskFile), "utf8") : options.task;
  if (!task?.trim()) throw new Error("Provide --task or --task-file.");
  const runSpecs = models.length
    ? models.map((model) => ({ provider: providers[0], model }))
    : providers.map((provider) => ({ provider, model: null }));
  if (options.allowWrite && runSpecs.length > 1) {
    throw new Error("Write-mode comparisons need isolated worktrees and are not supported in v0.1. Run one provider at a time.");
  }

  const statuses = new Map();
  for (const name of providers) {
    const status = inspectProvider(name);
    if (!status.available) throw new Error(`${name} is unavailable: ${status.error}`);
    statuses.set(name, status);
  }

  const timeoutMinutes = Number(options.timeoutMinutes || 15);
  if (!Number.isFinite(timeoutMinutes) || timeoutMinutes <= 0) throw new Error("--timeout-minutes must be a positive number.");
  const timeoutMs = timeoutMinutes * 60_000;
  const runs = [];
  for (const spec of runSpecs) {
    console.error(`Running ${spec.provider}${spec.model ? `/${spec.model}` : ""} (${options.allowWrite ? "workspace-write" : "read-only"})...`);
    runs.push(await runProvider(spec.provider, {
      cwd,
      task,
      model: spec.model,
      allowWrite: Boolean(options.allowWrite),
      timeoutMs,
      providerVersion: statuses.get(spec.provider).version,
    }));
  }

  const verification = await runVerification(options.verify, cwd, timeoutMs);
  const receipt = createReceipt({ task: task.trim(), cwd, runs, verification });
  const stamp = new Date().toISOString().replaceAll(":", "-").replaceAll(".", "-");
  const outputBase = options.output || path.join(cwd, ".ai-receipts", stamp);
  const paths = await writeReceipt(receipt, outputBase);
  console.log(JSON.stringify({ ...paths, summary: receipt.summary }, null, 2));

  if (receipt.summary.providersSuccessful !== receipt.summary.providersRequested || receipt.summary.verificationPassed === false) {
    process.exitCode = 1;
  }
}

function parseArgs(argv) {
  const options = {};
  const booleans = new Set(["allow-write"]);
  const valued = new Set(["provider", "providers", "model", "models", "task", "task-file", "cwd", "verify", "output", "timeout-minutes"]);
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) throw new Error(`Unexpected argument: ${token}`);
    const key = token.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    const rawKey = token.slice(2);
    if (!booleans.has(rawKey) && !valued.has(rawKey)) throw new Error(`Unknown option: ${token}`);
    if (options[key] !== undefined) throw new Error(`Duplicate option: ${token}`);
    if (booleans.has(rawKey)) options[key] = true;
    else {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`Missing value for ${token}`);
      options[key] = value;
      index += 1;
    }
  }
  return options;
}

function usage() {
  console.log(`AI Task Receipt

Usage:
  ai-receipt providers [--json]
  ai-receipt run --providers codex,claude --task "Inspect this repo" [options]

Options:
  --provider NAME           One provider (default: codex)
  --providers A,B          Sequential read-only comparison
  --model MODEL            Override one provider model
  --models A,B             Compare models through one provider
  --task TEXT              Task sent to each provider
  --task-file PATH         Read the task from a file
  --cwd PATH               Working directory (default: current directory)
  --verify COMMAND         Explicit local verification command
  --output PATH            Output base; writes PATH.json and PATH.md
  --timeout-minutes N      Per-process timeout (default: 15)
  --allow-write            Allow one provider to edit the workspace

Authentication:
  Codex, Claude, and Gemini reuse their own CLI login. This tool never reads or
  stores vendor credentials. API-key and custom-command adapters are planned.
`);
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
});
