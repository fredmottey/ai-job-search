# What this fork adds

This repo is [ai-job-search](https://github.com/ai-job-search-dev/ai-job-search) with a set of
additions and reworks built during one person's real job search, then scrubbed of their personal
data. The upstream history is intact, so you can still pull upstream updates (see `SETUP.md`,
section 8).

For a visual tour of every command, skill and agent, open the
[workflow map](https://fredmottey.github.io/ai-job-search/workflow-map.html) (the source is `docs/workflow-map.html`; open it locally in a browser).
It marks each part as new, improved or unchanged from the original project.

## New in this fork

| Area | What it is | Where |
| --- | --- | --- |
| Markdown resumes | One-page, letter-size resumes in Markdown, rendered to PDF with headless Chrome. No LaTeX needed. `Resumes/master.md` holds every approved bullet and a "Do not claim" list. | `/tailor-resume`, `Resumes/`, `templates/cv/markdown-resume/` |
| Two-reviewer resume check | After every resume, two reviewer agents read it in parallel as people at the target company: the hiring manager and a manager from a neighboring team on the panel. Grounded fixes are applied; disagreements come to you. | `/resume-review`, `.claude/agents/resume-reviewer.md` |
| Company case studies | Researches what a company has said publicly about its own engineering problems, then writes a one to two page case study on how you'd help. Only the company's own statements count as sources. | `/company-case-study`, `Companies/_template/` |
| Interview drill | Daily spaced-repetition drill. Claude asks a card cold, grades your answer against a rubric and reschedules it. Four example banks ship (test infrastructure, developer experience, backend core, backend and platform), plus timed coding practice. | `/drill`, `Drills/` |
| Content creation | Voice, outline and verify workflow for pages and messages you send. Includes a Playwright script that screenshots a page and flags broken links, dashes and phone overflow. | `.claude/skills/content-creation/` |
| More job portals | Hacker News "Who is hiring", a16z portfolio jobs, VC job boards, and Exa search (paid, needs your own key). | `.agents/skills/*-search/` |
| Search telemetry | Local JSONL log of how `/scrape`, `/rank` and `/notion-sync` behaved, with an optional relay to Grafana. Off unless you start sessions with `tools/cj`. | `tools/telemetry.py`, `tools/search_stats.py`, `tools/cj` |
| Sample candidate | A fictional candidate (Alex Example) with a master resume, a tailored resume, and one company folder with posting, research, case study and cover letter. | `examples/sample-candidate/` |

## Improved from the original

- `/apply` uses the Markdown resume and cover letter templates by default and runs the
  two-reviewer check in parallel with its own application review. The LaTeX path still works
  (`/add-template --use default`).
- Every per-company file lives in one folder, `Companies/<company-slug>/`: posting, research,
  case study, tailored resume, cover letter, outcome and interview prep.
- `/setup` asks for your target role families, the two reviewer lenses and your drill tracks,
  and creates `Resumes/master.md`.
- `/notion-sync` supports a page template and company research fields; `/gmail-sync`,
  `/interview`, `/outcome` and `/rank` read the per-company folder first.
- A verification checklist runs after every resume or cover letter
  (`.claude/skills/job-application-assistant/10-verification-checklist.md`).

## First run

1. Install the prerequisites in `SETUP.md` (Claude Code, Python, Bun). Google Chrome is needed
   to render resumes; LaTeX is optional.
2. Run `/setup`. It fills in your profile, target roles and reviewer lenses, and creates
   `Resumes/master.md` from `Resumes/master.example.md`.
3. Read `examples/sample-candidate/` to see what a finished master resume, tailored resume and
   company folder look like.
4. Run `/scrape`, then `/rank`, then `/apply <posting>` on one you like.
5. Optional: `/drill` each day, and `/company-case-study <company>` for roles you care about.

## Keep your data private

Your own `Resumes/master.md` and `versions/`, every `Companies/<slug>/` folder, your drill state
and the `Interesting Job Postings/` inbox are gitignored. The profile files that `/setup` fills
in (`CLAUDE.md` and `.claude/skills/job-application-assistant/0*-*.md`) are tracked, so if you
commit them, push only to a private repository.

## Optional integrations

All of these are off until you configure them. See "Optional integrations in this fork" in
`SETUP.md`.

- Notion sync (`/notion-sync`), through the Notion MCP server.
- Exa search, with your own `EXA_API_TOKEN`.
- Search telemetry relay to Grafana, through `tools/cj`.
- Gmail sync (`/gmail-sync`), through the Gmail MCP server.
