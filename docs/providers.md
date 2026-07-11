# Provider adapters

AI Task Receipt prefers authenticated local CLIs. API adapters may be added
later when no suitable CLI exists.

## Codex

The adapter invokes `codex exec` with JSON output, ephemeral session storage,
an explicit working directory, and read-only or workspace-write sandbox mode.
The task is sent through standard input.

Model overrides use Codex's `--model` flag:

```bash
ai-receipt run --provider codex --model gpt-5.6-luna --task-file task.md
```

## Claude Code

The adapter uses noninteractive print mode, JSON output, no session
persistence, and either `plan` or `acceptEdits` permission mode. Authentication
belongs to Claude Code.

## Gemini CLI

The adapter uses headless JSON output and `plan` or `auto_edit` approval mode.
Task text is sent through standard input rather than exposed in process
arguments.

## Grok and future providers

No dependable Grok CLI was available during the first implementation. Two
future paths are reasonable:

1. a custom-command adapter for an installed authenticated CLI;
2. an xAI API adapter that reads `XAI_API_KEY` from the process environment and
   never persists it.

The same rule should apply to every API adapter: credentials remain in the
provider environment or operating-system credential store, never in receipts.
