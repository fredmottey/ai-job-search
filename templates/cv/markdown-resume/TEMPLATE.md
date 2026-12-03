# Template: markdown-resume

- **Type:** CV
- **Source extension:** .md
- **Engine/toolchain:** headless Chrome via Resumes/scripts/render.py (display label only)
- **Page limit:** 1 page(s)
- **Fonts:** Inter (bundled in Resumes/style/fonts/, embedded at render time)
- **Class/packages:** standard (shared stylesheet Resumes/style/resume.css)

## Compile command

    cd <repo root> && python3 Resumes/scripts/render.py Resumes/versions/<file>.md

The PDF path comes from the `output:` front matter (relative to `Resumes/`), not from the source name. The script prints `OK` or `TOO LONG: N pages` and exits 1 over the limit. It writes nothing but the PDF (no build artifacts).

## Style rules

- Source file: `Resumes/versions/<company-slug>-<role-slug>.md`; output: `../Companies/<company-slug>/<First>_<Last>_Resume_<Company>_<Role>.pdf` (short CamelCase `<Company>`/`<Role>`, e.g. `AcmeRobotics_SRE`).
- Follow `Resumes/CLAUDE.md` and the `/tailor-resume` skill: every claim from `Resumes/master.md`, respect its "Do not claim" list and "Summary wording preferences"; start from the closest existing file in `Resumes/versions/`.
- Markdown format: `## Section`, `### Company · Location | Dates` (dates right-aligned), plain role line after `###`, `#### Subsection`, `- bullet`, one `**Label:** items` Skills line per paragraph, `<!-- notes -->` ignored.
- Front matter must be the very first lines; the posting URL goes in an HTML comment right after the closing `---`.
- Follow the punctuation rules in `03-writing-style.md`; date ranges use "to".
- Reorder and rename the most recent role's subsections so the posting's strongest matches lead; order Skills lines so the posting's named tools come first, never adding any.

## Known pitfalls

- A comment above the front matter makes the renderer ignore the front matter.
- Overflow: tighten wording (shorten lines that wrap by a word or two, merge related bullets, drop the weakest-matching bullet last). Never shrink type or edit `Resumes/style/resume.css`.
- `&amp;` and other entities print literally; write `&`. No blank lines between bullets.
- The renderer warns on an em dash; treat the warning as a failure.
- If the output PDF already exists, move the old one to `Resumes/Claude outputs/` with a date suffix before rendering.
- The skeleton is `template-skeleton.md`, not `template.md`: on a case-insensitive filesystem (macOS default) `template.md` and this `TEMPLATE.md` are the same file, so writing one overwrites the other.
