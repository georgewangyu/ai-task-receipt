# Runtime benchmarking

AI Task Receipt measures real agent runs, not abstract model inference alone.

## A useful first comparison

1. Choose one repository and one bounded task.
2. Run every candidate in read-only mode.
3. Keep provider configuration and timeout fixed.
4. Repeat at least three times.
5. Compare medians, failures, usage, and result quality.

Run a cold attempt, an immediate warm attempt, and a later repeat. This helps
separate startup and cache effects from stable latency.

## What to hold constant

- task text
- repository state
- permission mode
- verification command
- geographic/network environment
- provider CLI version
- model configuration and reasoning effort

## What not to claim

One task cannot establish a universal model ranking. A provider CLI may inject
different system instructions, tools, context, or safety policy. Subscription
load and rate limits also affect runtime.

Treat a receipt as evidence for this task, harness, account, and point in time.
Build reusable task suites before making broader performance claims.

## Recommended scorecard

- completion and verification outcome
- time to first output
- total duration
- input, cached, output, and reasoning tokens
- retries and failures
- human interventions
- changed files and artifact hashes
- qualitative correctness against an explicit rubric

The final four fields require additional worktree and artifact support planned
for a later release.
