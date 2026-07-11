# Roadmap

## Next

- create one isolated Git worktree per provider
- run verification separately inside each worktree
- record Git diff summaries and artifact hashes
- normalize common token and cost fields without discarding raw provider usage
- add fixture coverage for Claude and Gemini JSON responses

## Later

- custom-command provider adapter
- xAI/Grok API adapter using environment-only credentials
- reusable task suites and scoring rubrics
- parallel execution with explicit concurrency and budget limits
- signed or content-addressed receipts
- optional hosted receipt viewer

## Non-goals for version 0.1

- claiming a universal model leaderboard
- bypassing vendor authentication or rate limits
- storing user API keys
- running multiple write-capable agents against one checkout
