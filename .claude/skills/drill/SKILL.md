---
name: drill
description: Daily spaced-repetition interview drill for the user's target roles (the drill tracks in 01-candidate-profile.md, one question bank per track in Drills/banks/). Claude plays the interviewer, asks each due card cold, grades the answer against the card's rubric, and reschedules it. Use when the user says "/drill", "drill me", "interview drill", "quiz me for interviews", or names a card ID such as BE-C04.
argument-hint: "[quick | mock <card ID> | <card ID> | track <PREFIX>]"
---

# /drill: daily interview drill

The banks live in `Drills/banks/*.md` (sections: Concepts, Coding, Debugging, Scenarios, System design, Your experience). Each card's ID prefix is its track (`BE-C04` is track `BE`). Scheduling state is `Drills/state.json`, managed only through the script:

> **Windows:** run these tools as `python`, not `python3`.

```
python3 .claude/skills/drill/drill.py today            # today's set (stable within a day)
python3 .claude/skills/drill/drill.py show <ID>        # question only: what you read out
python3 .claude/skills/drill/drill.py show <ID> --full # rubric, story, sources: for grading
python3 .claude/skills/drill/drill.py grade <ID> <1-4> # reschedule
python3 .claude/skills/drill/drill.py stats            # progress and leeches
python3 .claude/skills/drill/drill.py list             # every card ID and title
```

**Tracks and weights.** The user's drill tracks are listed under "Target Roles and Review Lenses" in `.claude/skills/job-application-assistant/01-candidate-profile.md`. On the first session, if `Drills/state.json` has empty `settings.weights`, offer to set them from that list (for example `{"BE": 4, "DX": 2}`) by editing `state.json`; until then every track found in the banks gets equal weight. The repo ships four example banks (test infrastructure `TI`, developer experience `DX`, backend core `BE`, backend and platform `BP`). If the user's target roles are elsewhere, offer to draft a new bank in the same card format, and to move unused banks out of `Drills/banks/`.

**Context files.** Read `Drills/MISSION.md` (what the user is preparing for; create it from `Drills/MISSION.example.md` if missing) and `Drills/NOTES.md` (running notes, if present) at the start of every session.

`Drills/coding/` is a set of timed coding problems in an online-assessment style (`python3 Drills/coding/run.py <id>`; see its `README.md`). It is not part of the card banks or scheduling: when the user asks to practice those problems, review their file in `Drills/coding/problems/` after running it, and never write the solution before they have attempted it.

## Arguments

- none: today's set (reviews first, then new cards).
- `quick`: today's set capped at 3 cards.
- `<ID>`: drill that one card now (still grade it).
- `track <PREFIX>`: today's set from one track only (`today --track BE`).
- `mock <ID>`: a 45-minute mock round on one System design card: the user drives, you interrupt with the card's follow-ups and the rubric's gaps the way a real interviewer would, then grade.

## Session loop

1. Run `today` and state the plan in one line (for example "4 cards: 2 reviews, 2 new, about 25 minutes").
2. For each card:
   1. Run `show <ID>` and present the question exactly as written, as the interviewer. No hints, no rubric, no topic primer. Desirable difficulty is the point.
   2. The user answers as they would in the interview: typed, dictated, or code. Coding cards: they write `Drills/scratch/<ID>.py` (or `.ts`) with tests; run them and read the code. Never write the solution before they have attempted it.
   3. Ask one follow-up: from the card's `Follow-ups:` if it has them, otherwise probe the weakest rubric point they skipped. This is what real interviewers do and where depth shows.
   4. Run `show <ID> --full` and grade against the rubric:
      - **1 missed**: wrong, or most rubric points absent.
      - **2 shaky**: right direction, missing key points, or needed the follow-up to get there.
      - **3 solid**: covered most rubric points clearly and correctly.
      - **4 interview-ready**: complete, crisp, structured, concrete example included, handled the follow-up.
   5. Feedback, short: what landed, which rubric points were missing, then a tight model answer of about 60 to 90 seconds spoken, in the user's voice. A card's `Story:` line is a prompt for which of the user's own experiences fits; build the story only from facts in `Resumes/master.md`, with its wording rules. Where the user has no matching experience, the model answer says so honestly ("I haven't run X in production; here's how I'd approach it").
   6. Run `grade <ID> <n>`. The user may dispute a grade; take their reasoning seriously and regrade if it holds up.
3. Close the session:
   - Run `stats`. Report the cards done, the grades, the next due date, and any leeches.
   - Append to `Drills/log/<YYYY-MM-DD>.md`: card ID, grade, the one thing to fix next time.
   - Optionally write a learning record in `Drills/learning-records/` (a short title plus 1 to 3 sentences) when the user showed real understanding of something non-trivial or corrected a misconception. Coverage alone does not count.
   - For a leech (missed twice or more), offer a focused lesson on that topic rather than more repetitions.

## Rules

- **Facts:** the rubrics are summaries. When correcting the user on a factual point that is not in the rubric, or when they dispute the rubric, check the card's `Source:` or a source in `Drills/RESOURCES.md` before insisting. Don't trust memory for specifics like version names or API behavior. If a rubric line turns out wrong, fix the bank and say so.
- **Never invent experience.** Stories come only from `Resumes/master.md` and respect its "Do not claim" list. When the user tells a story with new facts (numbers, tools, outcomes), ask whether to add them to `master.md`; add only what they confirm.
- **Gaps:** when a drill shows a gap not already in `Resumes/skills-to-work-on.md`, add it there the same session (create the file if missing).
- **Bank edits:** new cards follow the card format at the top of each bank. Keep IDs stable; never renumber, since `state.json` is keyed by ID.
- Follow the writing rules in `03-writing-style.md`. Name **Claude Code** when AI tooling comes up.
- Keep the pace brisk: one card at a time, short feedback, no lectures. A full session should take 25 to 30 minutes.
