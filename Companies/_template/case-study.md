---
name: <Short title naming the outcome, e.g. Keeping verification ahead of AI-assisted delivery>
tagline: A case study by <Your Name>, for the <Role> role at <Company>
contact: <Your Name> · <your email> · <your LinkedIn URL> · <Month Year>
output: ../Companies/<slug>/<First>_<Last>_<Company>_Case_Study.pdf
max_pages: 2
class: case-study
---
<!-- HOW TO USE (delete nothing here; comments don't render)
     - Reference example (fictional): examples/sample-candidate/Companies/example-co/case-study.md.
     - Audience: a prospective hiring manager. You are a curious, respectful outsider building on what
       the company's engineers have shared publicly. Never diagnose them or imply they are failing.
     - Build only on research.md. The challenge must be something the company or its engineers said
       publicly (blog, talk, podcast, employee post). Check Companies/_sources.md before searching.
     - Experience comes from Resumes/master.md only. If the approach needs something not there, ask the user.
     - Each "Where I'd start" step should tie to a company detail or a cited industry result with
       numbers (reusable research rows live in Companies/_sources.md).
     - Write each paragraph on a single line; every line break starts a new paragraph.
     - Follow 03-writing-style.md (the default avoids em dashes). Render: python3 Resumes/scripts/render.py Companies/<slug>/case-study.md
       It must stay within max_pages. Read the PDF before calling it done. -->

## Overview
While applying for this position, I was curious about the pain points the engineering team at <Company> experiences, and I wanted to share some high-level thoughts, from my limited outsider's standpoint, on the steps I would take to address them.
<Adapt to company size, e.g. "With thousands of engineers spread across different functions and business units, I'm sure different units experience slightly different pain points."> <Set up the problem in plain words, with the stakes in terms of the company's own customers, e.g. "before it reaches shoppers and sellers"; "One theme stood out in my research:" is optional, only if it reads naturally.> <Engineer name> has noted that "<short quote>," <and a one-clause paraphrase of the rest>.
<One sentence on your most relevant experience, from Resumes/master.md, with its scale>, and this is the kind of problem I enjoy most. Here's how I'd approach it.

## <The challenge, framed as an outcome for engineers in your own wording, e.g. Shortening the feedback loop around AI-written code>
<!-- "#### The challenge" (where and who said it, with the quote) is optional. The default merges the
     challenge into "Why it matters now". -->
#### Why it matters now
<Open with the company's own words, cited ([<Source title>](<url>), <Month Year>). If the quote is about a related but different problem, say what the author meant, then bridge from your experience. Then two to four sentences on why this grows at their scale right now (recent change such as AI adoption, team count, ownership model, regulation), and what it costs (a clearly labeled rough illustration is fine). Plain reasoning, no new claims about the company.>

#### Where I'd start
<!-- Short bold lead per step that tells the story in a scan; nested sub-bullets are fine. Put
     company-specific platforms (skills library, CI, dev environments) inside the steps; no separate
     rollout section by default. Lead with the most distinctive idea. Any step that routes or gates work
     gets a safe trial (e.g. shadow mode), and no step should undercut the document's own argument. -->
- **<Most distinctive step, bold lead.>**
  - <What it is, tied to a company detail or a cited result with numbers ([Author et al., Year](<url>)).>
- **Telemetry.**
  - <Telemetry only (no pairing sessions or interviews in this step); "If it isn't already in place, add telemetry that captures ...">
- **<Step 3, bold lead.>**
  - <What it is, and how you'd trial it safely, e.g. shadow mode before it changes anyone's workflow.>
- **Measure and iterate.**
  - <Two or three measures, then how you'd pick the next bottleneck.>

<!-- OPTIONAL SECOND CHALLENGE. Default is one challenge in depth. Only add a second if it is short and
     the page limit allows. Same headings as above.
## <Second challenge>
#### Why it matters now
#### Where I'd start
-->

## Where my experience matters
<Three to five sentences from Resumes/master.md only, most relevant first, each with its result.> <Include research or partial work honestly, e.g. "I also researched ..., though we didn't get to implement it."> I acknowledge that <Company> works at a much larger scale than <your most recent employer>, but I'm excited to bring these lessons to a bigger challenge.
<!-- If the company is not larger than your most recent employer, adapt the last sentence, e.g. "works in a different domain". -->

## Sources
- [<Title>](<url>), <Name>, <Venue>, <Full date>
- <Company> Tech: [<Title>](<url>), [<Title>](<url>)
- Research: [<Title>](<url>) (<Org>, <Year>); [<Title>](<url>) (<Org>, <Year>)
