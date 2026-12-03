# hn-hiring-cli

Searches Hacker News "Who is hiring?" threads and YC job ads through the public HN Algolia API. Zero runtime dependencies.

```bash
bun install          # dev types only
bun run typecheck
bun run test         # live smoke tests (network)
bun run src/cli.ts search -q "SDET" --format table
```

See `../SKILL.md` for flags and `../url-reference.md` for the API.
