# Getting started

This guide covers installation, vendor authentication, and the first real run.

## Requirements

- macOS or Linux
- Node.js 20 or newer
- at least one supported vendor CLI
- an account entitled to use the selected provider and model

## Install from source

```bash
git clone https://github.com/georgewangyu/ai-task-receipt.git
cd ai-task-receipt
npm test
```

You can invoke the executable directly:

```bash
./src/cli.js --help
```

Or create a local global link:

```bash
npm link
ai-receipt --help
```

## Vendor login

AI Task Receipt does not implement a second credential store. Authenticate with
the vendor CLI first:

```bash
codex login
claude auth login
gemini
```

Then inspect installed adapters:

```bash
ai-receipt providers --json
```

The command proves that the executable starts and reports a version. It does
not make a billable request and therefore cannot prove model entitlement.

## Choose a specific binary

Machines often contain multiple versions of the same CLI. Override the binary
without modifying global `PATH`:

```bash
export AI_RECEIPT_CODEX_BIN="/path/to/codex"
export AI_RECEIPT_CLAUDE_BIN="/path/to/claude"
export AI_RECEIPT_GEMINI_BIN="/path/to/gemini"
```

For example, some GPT-5.6 deployments require a newer Codex binary than an
older Homebrew or `/usr/local/bin` installation.

## First run

Begin with a bounded read-only task:

```bash
ai-receipt run \
  --provider codex \
  --task "Read this repository and identify the test command. Do not edit." \
  --cwd /path/to/repository \
  --timeout-minutes 5
```

Use `--task-file` when prompts contain private context or shell-sensitive
characters. The task is sent to provider CLIs through standard input where the
provider supports it, keeping it out of process arguments.

## Write mode

Write mode must be explicit:

```bash
ai-receipt run \
  --provider codex \
  --task-file task.md \
  --cwd /path/to/repository \
  --allow-write \
  --verify "npm test"
```

Version 0.1 refuses multi-provider write comparisons because providers would
otherwise edit the same checkout. Isolated worktrees are on the roadmap.
