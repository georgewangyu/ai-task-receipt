# AI Task Receipt

Run the same task through authenticated AI coding CLIs and get a comparable,
shareable receipt: model, runtime, time to first output, usage, exit status, and
verification result.

```text
| Model           | First output | Duration | Status |
|-----------------|-------------:|---------:|--------|
| gpt-5.6-sol     |        613ms |    3.34s | exit 0 |
| gpt-5.6-terra   |        616ms |    2.85s | exit 0 |
| gpt-5.6-luna    |        582ms |    2.72s | exit 0 |
```

AI Task Receipt is a local-first alpha for builders who want evidence from
real tasks instead of relying only on model launch claims or generic
benchmarks.

## Why it exists

Choosing an agent now means comparing more than answer quality. Builders also
care about latency, context overhead, token usage, retries, permissions,
verification, and whether the requested work actually finished.

AI Task Receipt wraps installed vendor CLIs, reuses their existing login, and
writes both JSON and Markdown run receipts. It does not ask you to paste your
Codex, Claude, or Gemini API keys into another tool.

## Quickstart

Requirements: Node.js 20+ and at least one supported vendor CLI.

```bash
git clone https://github.com/georgewangyu/ai-task-receipt.git
cd ai-task-receipt
npm test
./src/cli.js providers
```

Run a read-only comparison:

```bash
./src/cli.js run \
  --providers codex,claude,gemini \
  --task "Inspect this repository and identify its test command" \
  --cwd /path/to/repository
```

Compare several models exposed by one provider:

```bash
./src/cli.js run \
  --provider codex \
  --models gpt-5.6-sol,gpt-5.6-terra,gpt-5.6-luna \
  --task "Reply with exactly: receipt-ok" \
  --cwd /path/to/repository
```

Receipts are written to `.ai-receipts/<timestamp>.json` and
`.ai-receipts/<timestamp>.md` unless `--output` is supplied.

`exit 0` means the provider process completed successfully. It is not, by
itself, proof that the task result was correct; use `--verify` and an explicit
quality rubric for that.

## Supported providers

| Provider | Authentication | Status |
| --- | --- | --- |
| Codex CLI | Existing ChatGPT/Codex login | Alpha adapter |
| Claude Code | Existing Claude login | Alpha adapter |
| Gemini CLI | Existing Google/provider login | Alpha adapter |
| Grok | Not yet implemented | Planned |

Installation detection does not guarantee that a vendor login or model
entitlement is valid. Real runs still consume the vendor account's allowance or
billable usage.

## Documentation

- [Getting started](docs/getting-started.md) — installation, login, first run,
  and binary overrides
- [Understanding receipts](docs/receipts.md) — fields, metrics, redaction, and
  limitations
- [Runtime benchmarking](docs/runtime-benchmarking.md) — designing fair and
  repeatable comparisons
- [Provider adapters](docs/providers.md) — current CLI contracts and future API
  support
- [Security](SECURITY.md) — trust boundaries and safe use
- [Roadmap](ROADMAP.md) — isolated worktrees, verification, artifacts, and
  normalized cost

## Project status

This is a trusted-user macOS/Linux alpha. Read-only comparisons work today.
Write mode supports one provider at a time; fair multi-provider write
comparisons require isolated worktrees and remain the next major milestone.

The included tests use mock providers and do not spend model credits.

## Contributing

Issues and focused pull requests are welcome. Start with
[CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
