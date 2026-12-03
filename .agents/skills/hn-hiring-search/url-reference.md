# HN Algolia API reference (hn-hiring-search)

Base: `https://hn.algolia.com/api/v1` - public, no auth, JSON. No robots.txt on the host (404).

## Endpoints used

| Purpose | Request |
|---|---|
| Find monthly threads | `GET /search_by_date?tags=story,author_whoishiring&hitsPerPage=40` → keep hits whose `title` starts `Ask HN: Who is hiring?` (the same account also posts "Who wants to be hired?" and "Freelancer?") |
| Search a thread | `GET /search_by_date?tags=comment,story_<storyId>&query=<q>&typoTolerance=false&numericFilters=created_at_i><unix>&hitsPerPage=50&page=<0-based>` |
| YC job ads | `GET /search_by_date?tags=job&query=<q>&typoTolerance=false&numericFilters=created_at_i><unix>&hitsPerPage=50&page=<0-based>` |
| Detail | `GET /items/<id>` → `type` `comment` (thread posting: `text`, `parent_id`, `story_id`) or `job` (`title`, `text`, `url`) |

## Parameters

| Param | Notes |
|---|---|
| `tags` | AND-combined comma list: `comment,story_<id>`; `job`; `story,author_whoishiring` |
| `query` | Full-text. Default typo tolerance is very loose ("SDET" matched 16, 1 real) - always send `typoTolerance=false` |
| `numericFilters` | `created_at_i><unix seconds>` for posting age |
| `page` | 0-based; the CLI's `--page` is 1-based |

## Response fields

- Search hit: `objectID`, `created_at` (ISO), `created_at_i`, `parent_id`, `story_id`, `comment_text` (HTML) for comments; `title`, `story_text`, `url` for jobs.
- **Top-level filter:** a thread posting has `parent_id == story_id`. Anything else is a reply and is dropped.
- Comment HTML uses `<p>` for paragraphs, `<a href>` for links, `<i>`, `<pre><code>`, and entities like `&#x2F;`.

## Verified 2026-11-10

November 2026 thread `50338728` had 220 top-level postings. 33 YC job ads appeared in the last 60 days.
