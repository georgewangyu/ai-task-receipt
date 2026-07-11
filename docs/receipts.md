# Understanding receipts

Each run writes a machine-readable JSON receipt and a human-readable Markdown
receipt.

## Core fields

- provider, model, and provider CLI version
- permission mode
- start and end timestamps
- time to first provider output
- total process duration
- exit code, signal, and timeout state
- provider-reported usage when available
- result, stdout, and stderr
- optional verification command and result
- task SHA-256

A successful provider exit means the CLI process finished without an error. It
does not establish that the answer or code is correct. Pair process status with
an explicit verification command and a task-specific quality rubric.

## What the metrics mean

`firstOutputMs` measures the delay between launching the provider process and
receiving its first stdout or stderr bytes. It includes CLI initialization and
may include warnings before model output.

`durationMs` measures the full provider subprocess lifetime. It is the closest
current approximation of user-perceived completion time.

Usage comes directly from each provider's JSON output. Fields are intentionally
not normalized yet because providers expose different token and cost schemas.

## Context overhead

A tiny task can still report a large input-token count when an agent CLI loads
workspace instructions, skills, plugins, MCP configuration, or cached context.
That context tax is part of the real agent runtime, but should be separated from
task prompt size when interpreting results.

## Safety and integrity

Output streams are bounded and common token shapes are redacted. Receipts still
contain the task and model result by design. Review them before sharing.

Files are written through temporary files and atomic renames. A task hash helps
identify the tested prompt. Receipts are not signed attestations and do not yet
hash every artifact or Git diff.
