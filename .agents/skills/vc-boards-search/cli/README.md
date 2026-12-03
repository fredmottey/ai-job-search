# vc-boards-cli

Searches 16 VC portfolio job boards (Consider, Getro and Greylock; list in `src/boards.ts`) from their public pages. Zero runtime dependencies.

```bash
bun install          # dev types only
bun run typecheck
bun run test         # offline unit tests + live smoke tests (network)
bun run src/cli.ts search -q "test infrastructure" --us --jobage 14 --format table
```

See `../SKILL.md` for flags and `../url-reference.md` for the endpoints.
