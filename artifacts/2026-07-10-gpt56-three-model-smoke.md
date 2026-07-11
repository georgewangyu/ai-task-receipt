# GPT-5.6 Three-Model Smoke Receipt

Snapshot: 2026-07-10 19:05 PT (2026-07-11 02:05 UTC)

Task: `Do not inspect or modify files. Reply with exactly: receipt-ok`

Provider: Codex CLI `0.144.0-alpha.4`, using the authenticated binary bundled
with the ChatGPT desktop app. Mode: read-only. Runs were sequential.

| Model | Status | First output | Total duration | Input tokens | Cached input | Output tokens | Result |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| `gpt-5.6-sol` | pass | 613 ms | 3,339 ms | 20,530 | 8,960 | 6 | `receipt-ok` |
| `gpt-5.6-terra` | pass | 616 ms | 2,850 ms | 20,530 | 9,472 | 6 | `receipt-ok` |
| `gpt-5.6-luna` | pass | 582 ms | 2,715 ms | 19,339 | 8,960 | 6 | `receipt-ok` |

All three models followed the exact-output instruction and exited successfully.
These figures are smoke-test timings, not a model-quality benchmark. Much of
the large input-token count comes from Codex startup context, workspace
instructions, skills, and plugins rather than the one-line task.

## Compatibility finding

The first attempt correctly failed all three runs through the default Codex CLI
`0.136.0`; a retry through Homebrew Codex `0.142.0` also failed. Both returned
that GPT-5.6 requires a newer Codex version. The ChatGPT-bundled Codex
`0.144.0-alpha.4` succeeded. The prototype now supports
`AI_RECEIPT_CODEX_BIN` so users can choose a compatible installed binary
without changing their global `PATH`.
