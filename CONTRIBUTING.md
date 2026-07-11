# Contributing

Focused issues and pull requests are welcome.

## Development

```bash
npm test
npm run check
```

Tests must not make paid model calls. Use mock executables and fixture outputs
for provider compatibility, parsing, timeout, and redaction behavior.

## Pull requests

- keep provider-specific behavior behind an adapter
- preserve read-only defaults
- never log or commit credentials
- document new receipt fields
- add tests for new command flags and provider output schemas
- distinguish a single-task receipt from a statistical benchmark

For provider adapters, include the tested CLI version and a link to the
vendor's public command documentation when available.
