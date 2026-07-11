# Security

AI Task Receipt launches local agent CLIs that may read files, invoke tools,
use network access, and consume paid account allowances.

## Safe defaults

- provider runs default to read-only or plan mode
- write access requires `--allow-write`
- dangerous permission-bypass flags are not added
- multi-provider write comparisons are refused in version 0.1
- subprocess environments use a small allowlist
- output is bounded and common credential patterns are redacted
- timed-out POSIX process groups receive `SIGTERM` followed by `SIGKILL`

## Trust boundary

Run the tool only in repositories you trust. Vendor CLIs may load their own
configuration, instructions, plugins, hooks, extensions, or credential stores.
AI Task Receipt does not turn those CLIs into a hermetic sandbox.

Receipts include prompts and model output. Redaction is best effort. Review a
receipt before publishing or attaching it to an issue.

## Reporting vulnerabilities

Please use GitHub's private vulnerability reporting for sensitive security
issues. Do not include live credentials, private prompts, or proprietary source
code in a public issue.
