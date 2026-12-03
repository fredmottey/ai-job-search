# Resumes

This folder holds the user's resume versions as Markdown, plus the tooling that turns them into
one-page PDFs. The tooling (`scripts/`, `style/`) and the `*.example.md` templates are tracked; the
user's own `master.md`, `versions/`, `skills-to-work-on.md` and any PDFs are gitignored and never
committed. Company research lives in `../Companies/<company-slug>/`.

## Layout

- `master.md`: every approved bullet, fact, tagline, and summary, plus a "Do not claim" list. Source of
  truth. Created by `/setup` from `master.example.md` (or copy it by hand). A filled-in fictional
  example lives in `../examples/sample-candidate/Resumes/master.md`.
- `versions/*.md`: one file per tailored resume. Each sets its PDF name in `output:` front matter.
- `style/resume.css`: shared look (Inter, letter size, one page). Fonts live in `style/fonts/` (SIL Open
  Font License, see `OFL.txt`) and get embedded at render time.
- `scripts/render.py`: renders Markdown to PDF with headless Chrome. No pip installs needed.
- `skills-to-work-on.md`: gaps that keep showing up in postings, with a work plan. Created from
  `skills-to-work-on.example.md`. A study list, never a resume source.
- Company-specific PDFs render into `../Companies/<company-slug>/`, next to that company's posting and
  case study.
- `build/`: HTML kept only when the renderer runs with `--html` (only when the user asks). Safe to delete.

## Render

From the repo root:

```
python3 Resumes/scripts/render.py Resumes/versions/<name>.md
```

(From inside `Resumes/`, `python3 scripts/render.py versions/<name>.md` works too.)

The script prints OK or "TOO LONG: N pages" and exits 1 if the PDF is over one page. After every
render, open the PDF with the Read tool and look at it before saying it's done. Set `CHROME=/path/to/browser`
if Chrome is not found (Chromium, Edge and Brave also work).

## Markdown format

```
---
name / tagline / contact / output (PDF file name)
---
## Section                    section heading with rule
### Company · Location | Dates   dates right-aligned
Plain line right after ###    role line
#### Subsection               bold subheading
- bullet
**Label:** items              one Skills line per paragraph
<!-- notes -->                ignored
```

## Tailoring a resume for a new job

Use `/tailor-resume <company or posting>`; it follows these steps.

1. Get the full posting (title, responsibilities, basic and preferred qualifications, salary, locations)
   and save it to `../Companies/<company-slug>/posting-<role-slug>.md` if it isn't there yet. If that
   folder has a `research.md`, read it and use it to decide what to lead with.
2. Copy the closest existing version in `versions/` (or the sample candidate's) to a new file named
   `<company>-<role>.md`, and set
   `output: ../Companies/<company-slug>/<First>_<Last>_Resume_<Company>_<Role>.pdf` (the path is relative
   to `Resumes/`). Front matter must be the first lines of the file; put the posting URL in an HTML
   comment right after the closing `---` (a comment above the front matter makes the renderer ignore it).
3. Rewrite the tagline and summary for the posting. Reorder and rename the most recent role's
   subsections so the strongest matches come first. Pick and reword bullets from `master.md`.
4. Show the user the .md summary first and render only when they say to (or after asking). Then
   render, fix any overflow by tightening wording (not by shrinking the font), and look at the PDF.
5. Say what changed and which posting requirements the resume doesn't cover, so the user can prepare
   for them in interviews.
6. Re-rendering overwrites the existing PDF; don't archive the old version.

## Rules

- Never add a claim, number, tool, or responsibility that isn't in `master.md`. If a posting asks for
  something the user might have, ask them. When they confirm something new, add it to `master.md` too.
- Respect the "Do not claim" list in `master.md`.
- Follow the punctuation rules in `../.claude/skills/job-application-assistant/03-writing-style.md`
  (the shipped default: no em dashes; "to" for date ranges). The renderer warns on an em dash.
- One page, letter size. Keep the shared style; per-version CSS tweaks are a last resort.
- Keep content changes in `versions/` and `master.md`. Change `style/resume.css` only when the user
  asks for a design change, and re-render every version after.
