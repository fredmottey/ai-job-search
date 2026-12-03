---
name: content-creation
description: Voice, outline and verify workflow for anything the user will send or publish. Use before writing or revising a page, case study, explainer, post, cover letter, or a message to a person (LinkedIn, email), including small fixes to a piece already published.
---

# Content creation

Three habits that save rounds of rework: read the user's voice before writing, agree on a short
outline before building anything, and verify the output before the user sees it.

Pick the branch first:

- **New piece** (a page, case study, explainer, post, site section): steps 1 to 6.
- **Short message** (LinkedIn, email, a few paragraphs): step 1, then draft it as paste-ready text and
  run the step 5 text checks. The draft is its own outline.
- **Edit to an existing piece** (wording fixes, a new link, a changed line): step 1, then steps 4 to 6.
  A restructure (adding, removing or reordering sections, or a new visual) is a new piece: go back to step 2.
- **Another skill owns the workflow** (`tailor-resume`, `company-case-study`, `apply`): follow that skill,
  and add step 1 at the start and step 5 before showing the user.

## 1. Load the voice

Read `.claude/skills/job-application-assistant/03-writing-style.md` in full, including "House
punctuation" and "Outreach message voice". If the user keeps a longer voice guide elsewhere (a personal
site's style doc, for example), they can name its path in `03-writing-style.md`; read that too. When
the piece makes any claim about the user's work, also read `Resumes/master.md`, including its "Do not
claim" list.

Done when these are read in the current context (re-read them after a compaction).

## 2. Brief

Write a brief of at most eight lines, each filled from a source or marked `[ask the user]`:

- **Question**: the exact question this piece answers, quoted in the reader's words from the source
  (call notes, email, posting). Answer the question they asked, at its full width.
- **Reader**: who reads it and what they will do with it.
- **Key points**: the user's two or three points, in their words where they gave them.
- **Reuse**: the user's existing work that already covers part of this. Search `Companies/<slug>/`
  and earlier drafts before writing new material.
- **Length**: a budget (one screen, two pages, five sentences).
- **Out of scope**: what to leave out, and claims to avoid.

## 3. Outline gate

Under the brief, write a plain-text outline of about ten lines: one line per section (its heading and
the one point it makes), each visual as a one-line description (`diagram: push to merge, with where it
waits`), and the closing line.

Send the brief and outline together in one message, then stop and wait for the user. When they ask for
changes, revise the outline text and send it again. Start building only after they approve the outline.

## 4. Build

Build one draft from the approved outline.

- Name the target before the first edit: the full path of the file, and where it is published (artifact
  URL, site route) if anywhere. Edit only that file.
- The user may edit files between turns. Re-read the file before editing it, and keep their changes.

## 5. Verify

For every HTML output, run:

> **Windows:** run these tools as `python`, not `python3`.

```bash
python3 .claude/skills/content-creation/verify.py <file.html> --out <scratch dir>/verify-<name>
```

It needs Python Playwright (`pip install playwright && playwright install chromium`). It renders
desktop and phone screenshots, clicks every button, tab, toggle and summary and screenshots each state,
and flags dashes, console errors, broken in-page anchors, duplicate ids, broken images, phone overflow,
grid rows with missing tiles, and clicks that changed nothing. For Markdown or plain text, the same
script runs the dash check. (If the user is fine with dashes, ignore that finding and say so.)

Then check by reading:

- **Screenshots**: open every one with Read. Each click state shows the content its label promises.
- **Target**: the diff touches only the intended file, and the file being published is the one on disk.
- **Claims**: each matches `master.md`, labeled shipped, prototype, research or proposal.
- **Voice**: the rules in `03-writing-style.md`.
- **Links**: each link goes to the page its text names (the script lists them).

Fix what fails and run it again. Done when the script exits 0, or each remaining finding is explained,
and every screenshot has been looked at. Report the checks as a short pass/fail list when presenting
the draft, with anything unfixed at the top.

## 6. Release

Publish, push or deploy only when the user says to, and only to the location they named. After release,
check the live copy matches the file that was verified. Never send a message or email for the user:
draft it and let them send it.
