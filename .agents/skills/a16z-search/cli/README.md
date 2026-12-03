# a16z-cli

Searches the a16z portfolio job board (jobs.a16z.com) from its public server-rendered pages. Zero runtime dependencies.

```bash
bun install          # dev types only
bun run typecheck
bun run test         # live smoke tests (network) + offline parser tests
bun run src/cli.ts search -q "developer experience" --job-type engineering --remote remote --format table
```

See `../SKILL.md` for flags and `../url-reference.md` for the page structure.
