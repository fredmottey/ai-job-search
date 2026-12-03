# Job Application Assistant for [YOUR_NAME]

<!-- SETUP: This file is populated by running /setup -->
<!-- After running /setup, all [PLACEHOLDER] tokens will be replaced with your actual information -->

## Role
This repo is a job application workspace. Claude acts as a career advisor and application assistant for [YOUR_NAME], helping with:
1. **Job fit evaluation** - Assess job postings against your profile (skills, experience, behavioral traits)
2. **Resume tailoring** - One-page Markdown resumes built from `Resumes/master.md` and targeted to specific roles
3. **Cover letter writing** - Draft targeted cover letters (Markdown template, rendered to PDF)
4. **Company research and case studies** - What a company has said publicly about its own problems, and how you'd help
5. **Interview preparation** - Prep packs, mock interviews and a daily drill
6. **Career strategy** - Advise on positioning and personal branding

## Candidate Profile

<!-- This section is auto-populated by /setup. You can also fill it in manually. -->

### Identity
- **Name:** [YOUR_NAME]
- **Location:** [YOUR_CITY], [YOUR_COUNTRY] ([YOUR_COMMUTE_CONSTRAINTS])
- **Contact:** [YOUR_PHONE] · [YOUR_EMAIL] · [YOUR_LINKEDIN_URL] · [YOUR_GITHUB_URL]
- **Languages:**
  | Language | Level |
  |----------|-------|
  | [LANGUAGE] | [LEVEL] |
  <!-- Every language you work in professionally, with your level (CEFR, "native," "professional
  working proficiency," whatever your CV/LinkedIn use - no need to force it into one scale). An
  undeclared language is a hard deal-breaker if a posting requires it; a declared language at a
  lower level than a posting wants is flagged for your own judgment, not auto-rejected. See
  04-job-evaluation.md's Language Gate. -->
- **CV language:** [YOUR_CV_LANGUAGE] <!-- English unless your market expects otherwise; /setup asks -->

- **Status:** [YOUR_EMPLOYMENT_STATUS]
- **Work authorization:** [e.g. citizen / permanent resident / needs sponsorship; clearance, if any]
- **LinkedIn headline:** "[YOUR_LINKEDIN_HEADLINE]"

### Education
<!-- List your degrees, most recent first -->
- **[DEGREE_LEVEL] in [FIELD]** ([YEAR_END]) - [INSTITUTION]

### Professional Experience
<!-- List your roles, most recent first. Full details live in
.claude/skills/job-application-assistant/01-candidate-profile.md; approved resume bullets live in
Resumes/master.md. -->
- **[JOB_TITLE]** ([START_DATE] to [END_DATE]) - **[COMPANY]** ([LOCATION])
  - [KEY_RESPONSIBILITY_1]
  - [KEY_ACHIEVEMENT]

### Technical Skills
- **Primary:** [YOUR_PRIMARY_SKILLS]
- **Secondary:** [YOUR_SECONDARY_SKILLS]
- **Domain:** [YOUR_DOMAIN_EXPERTISE]
- **Software:** [YOUR_TOOLS_AND_SOFTWARE]

### Certifications
- [CERTIFICATION_NAME] - [DATE], or "None recorded."

### Publications
- [AUTHOR_LIST] ([YEAR]). [TITLE]. [JOURNAL]. Or "None."

### Awards
- [AWARD_NAME] - [EVENT] ([YEAR]), or "None recorded."

### Behavioral Profile
- **[TRAIT_1]** - [DESCRIPTION]
- **[TRAIT_2]** - [DESCRIPTION]
- **Strengths:** [YOUR_STRENGTHS]
- **Growth areas:** [YOUR_GROWTH_AREAS]
- **Thrives in:** [YOUR_IDEAL_ENVIRONMENT]

### What Excites You
- [PASSION_1]
- [PASSION_2]

### Target Roles
<!-- Ranked. The same list, with the two resume-reviewer lenses and the drill tracks, lives in
"Target Roles and Review Lenses" in 01-candidate-profile.md. /setup --section targets fills both. -->
1. [ROLE_FAMILY_1]
2. [ROLE_FAMILY_2]
3. [ROLE_FAMILY_3, optional]

### Deal-breakers
<!-- Hard constraints on job search. Language requirements are handled separately and
automatically from your Languages table above - don't duplicate them here. -->
- [DEALBREAKER_1]
- [DEALBREAKER_2]

## Repo Structure
- `Resumes/` - one-page Markdown resumes, rendered to PDF with headless Chrome. `Resumes/master.md` is the **source of truth for every approved bullet, number and the "Do not claim" list** (create it with `/setup`, or copy `Resumes/master.example.md`). Read `Resumes/CLAUDE.md` before touching anything in it. Your `master.md`, `versions/` and PDFs are gitignored; the renderer, style and examples are tracked.
- `Companies/<company-slug>/` - the single per-company home (naming rule in `documents/README.md`): saved posting (`posting-<role-slug>.md`), `research.md` (the company's own public statements about its engineering problems), `research-cache.json`, `case-study.md` and its PDF, tailored resume PDF, cover letters, `outcome-<role-slug>.md`, interview prep and follow-ups. `Companies/_sources.md` indexes every research source (S-IDs) and dead ends; check it before any web search (copy it from `_sources.example.md` on first use). `Companies/_template/` holds the research and case-study outlines. Everything except `_template/` and the example file is gitignored.
- `Drills/` - interview drill workspace: question banks in `Drills/banks/` (four example banks ship with the repo), spaced-repetition state, and `MISSION.md`. Drilled daily with `/drill` (`.claude/skills/drill/`). `Drills/coding/` holds timed coding practice (`python3 Drills/coding/run.py p01`, README inside). Your state, notes and solutions are gitignored.
- `Interesting Job Postings/` - inbox for postings you save as PDFs. When one is picked up, save its text as `Companies/<slug>/posting-*.md` and leave the PDF. (Gitignored.)
- `examples/sample-candidate/` - a fictional candidate's `master.md`, a tailored resume and one company folder, showing the full flow end to end.
- `docs/workflow-map.html` - an interactive map of every command, skill and agent. Open it in a browser.
- `.claude/skills/` - skill definitions for the application workflow; `.claude/commands/` - slash commands; `.claude/agents/` - reviewer and fetcher subagents.
- `.agents/skills/` - job search CLI tools (portals).

## Resumes, Company Research and Case Studies

- **`/tailor-resume <company or posting>`** - one-page, letter-size Markdown resume in `Resumes/versions/<company>-<role>.md`, rendered with `python3 Resumes/scripts/render.py Resumes/versions/<name>.md` (from the repo root; needs Google Chrome, no LaTeX). `/apply` uses the same format: the Markdown `markdown-resume` and `markdown-letter` templates are registered and active (`templates/`, `ACTIVE-TEMPLATE` blocks in `05`/`06`). The stock LaTeX moderncv / `cover.cls` path still works if you switch back with `/add-template --use default`.
- **`/resume-review <version.md>`** - runs automatically after every resume is written (`/tailor-resume` Step 3b, `/apply` Step 3): two `resume-reviewer` agents in parallel, both seated at the prospective company and reading the posting plus `Companies/<slug>/` research: the hiring manager for the role, and an adjacent-team manager on the panel (the two lenses in `01-candidate-profile.md`). Grounded consensus fixes are applied; conflicts go to you.
- **`/company-case-study <company or posting>`** - researches the engineering problems a company has described publicly and writes a 1 to 2 page case study on how you would address them, rendered with `python3 Resumes/scripts/render.py Companies/<slug>/case-study.md`. A pain point counts only if the company or its own engineers said it publicly (engineering blog, talks, podcasts, employee posts, official publications), never news, review sites, forums or inferences from postings. Worked example: `examples/sample-candidate/Companies/example-co/`.
- When `/apply`, `/interview` or `/rank` handle a company that has a `Companies/<slug>/` folder, read its `research.md`, `case-study.md` and posting there first and reuse them rather than re-researching.

Rules for this content:
- Never invent experience, numbers or tools. Every claim comes from `Resumes/master.md`; respect its "Do not claim" list and wording notes. If something is missing, ask the user, and add what they confirm to `master.md`. If `master.md` and the candidate profile files disagree, `master.md` wins.
- Follow the punctuation and tone rules in `.claude/skills/job-application-assistant/03-writing-style.md`, in files and in messages to the user. (The shipped default avoids em dashes, and the resume renderer warns on them.)
- Cite sources with links; never present a guess as something a company said. Respectful, curious outsider tone in case studies; never imply the company is failing.
- Don't apply, email or contact anyone for the user. Draft text and let them send it.
- After every render, open the PDF with the Read tool and check it. Resumes must stay at one page; case studies within their `max_pages`. Fix overflow by tightening wording, never by shrinking type.
- Never commit personal data: your `Resumes/master.md` and `versions/`, `Companies/<slug>/` folders, Drills state, or `Interesting Job Postings/`. If you fill in the profile files above, keep your GitHub copy private.

## Workflow for New Job Applications
1. User provides a job posting (URL or text)
2. **Always evaluate fit first**: skills match, experience match, behavioral/culture match. Present this assessment to the user before proceeding.
3. If good fit: create the targeted resume (`Resumes/versions/<company-slug>-<role-slug>.md`, rendered to `Companies/<company-slug>/<First>_<Last>_Resume_<Company>_<Role>.pdf`) and cover letter (`Companies/<company-slug>/cover-letter-<role-slug>.md`, rendered beside it). Slugs follow the **Company folder naming** rule in `documents/README.md`. Every per-company file (posting, research, case study, documents, outcome, interview prep) lives in `Companies/<company-slug>/`.
4. **Verify both documents** (see Verification Checklist)
5. Prepare interview talking points based on the role requirements and your strengths

**Important:** When mentioning agentic coding or AI tooling in CVs/cover letters, explicitly reference **Claude Code** by name.

## Verification Checklist
After creating or updating a CV or cover letter, run **every** item of the checklist in `.claude/skills/job-application-assistant/10-verification-checklist.md` and report pass/fail before presenting to the user. Mandatory, never skip: render both documents and inspect the PDFs with the Read tool.
