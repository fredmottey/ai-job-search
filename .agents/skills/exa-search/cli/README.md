# exa-cli

Zero-dependency Bun CLI behind the `exa-search` skill: finds US job postings on
Greenhouse / Lever / Ashby / Workday through the Exa search API, fetches posting text, and
researches employers. See `../SKILL.md` for usage and `../url-reference.md` for the API.

```bash
bun install            # dev types only
bun run typecheck
bun run test           # offline: runs against a local mock of the Exa API
EXA_LIVE=1 bun run test   # also runs the live smoke test (needs EXA_API_TOKEN; billed)
```

Requires `EXA_API_TOKEN` in the environment for real calls; it is never accepted as a flag.
`EXA_BASE_URL` exists only so tests can point the CLI at a loopback mock; any non-loopback
value is rejected so the key cannot be sent elsewhere.
