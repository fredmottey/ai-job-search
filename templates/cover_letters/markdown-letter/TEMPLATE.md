# Template: markdown-letter

- **Type:** Cover letter
- **Source extension:** .md
- **Engine/toolchain:** headless Chrome via Resumes/scripts/render.py (display label only)
- **Page limit:** 1 page(s)
- **Fonts:** Inter (bundled in Resumes/style/fonts/, embedded at render time)
- **Class/packages:** standard (shared stylesheet Resumes/style/resume.css, front matter `class: case-study`)

## Compile command

    cd <repo root> && python3 Resumes/scripts/render.py Companies/<company-slug>/<file>.md

The PDF path comes from the `output:` front matter (relative to `Resumes/`). `max_pages: 1` makes the script exit 1 on overflow. It writes nothing but the PDF.

## Style rules

- Source file: `Companies/<company-slug>/cover-letter-<role-slug>.md`; output: `../Companies/<company-slug>/<First>_<Last>_<Company>_<Role>_Cover_Letter.pdf`. Worked example: `examples/sample-candidate/Companies/example-co/cover-letter-platform-engineer.md`.
- Facts from `Resumes/master.md` only; if `Companies/<company-slug>/research.md` or `case-study.md` exists, open from a company-voiced point found there and stay consistent with it.
- Prose paragraphs, one per line; first person, warm and direct; name the gaps honestly; mention **Claude Code** by name for agentic tooling. No em dashes, no cliches (`03-writing-style.md`).
- Address a named person when the posting gives one, otherwise the team or "Dear Hiring Manager".

## Known pitfalls

- A paragraph broken across source lines renders as separate lines; keep each paragraph on one line.
- Overflow: cut sentences that restate a resume bullet first; never shrink type.
- `&amp;` prints literally; write `&`.
- The skeleton is `template-skeleton.md`, not `template.md`: on a case-insensitive filesystem (macOS default) `template.md` and this `TEMPLATE.md` are the same file, so writing one overwrites the other.
