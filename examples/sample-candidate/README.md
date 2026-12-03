# Sample candidate (fictional)

Everything in this folder is made up: **Alex Example**, their employers (Acme Logistics, Brightline
Payments), **Example Co**, its posting, its engineers and the sources cited. It exists to show what a
finished set of files looks like, so you can see the shape before you have your own.

| File | Made by | What it shows |
|---|---|---|
| `Resumes/master.md` | you, with `/setup` | Every approved fact, wording preferences, and the "Do not claim" list |
| `Resumes/versions/example-co-platform-engineer.md` | `/tailor-resume` | One tailored one-page resume, picked and reworded from `master.md` |
| `Companies/example-co/posting-platform-engineer.md` | `/apply`, `/tailor-resume` | A saved posting with its metadata |
| `Companies/example-co/research.md` | `/company-case-study` | Pain points the company stated publicly, with sources |
| `Companies/example-co/case-study.md` | `/company-case-study` | The one-page case study built on that research |
| `Companies/example-co/cover-letter-platform-engineer.md` | `/apply` | A cover letter in the Markdown letter template |

Render any of them from the repo root to see the PDF (needs Google Chrome):

```
python3 Resumes/scripts/render.py examples/sample-candidate/Resumes/versions/example-co-platform-engineer.md
python3 Resumes/scripts/render.py examples/sample-candidate/Companies/example-co/case-study.md
python3 Resumes/scripts/render.py examples/sample-candidate/Companies/example-co/cover-letter-platform-engineer.md
```

The PDFs land in `examples/sample-candidate/Companies/example-co/` and are gitignored. Your own files go
in `Resumes/` and `Companies/` at the repo root, never here.
