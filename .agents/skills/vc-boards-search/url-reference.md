# VC portfolio boards reference (vc-boards-search)

Verified 2026-11-10. User-Agent: `Mozilla/5.0 (compatible; vc-boards-cli/1.0)`.

## robots.txt

| Host | Result |
|---|---|
| jobs.sequoiacap.com, jobs.bvp.com, jobs.lsvp.com, jobs.kleinerperkins.com, jobs.gv.com, jobs.battery.com, jobs.baincapitalventures.com, careers.nea.com | `User-agent: *` allowed (only LinkedInBot disallowed) |
| jobs.accel.com, jobs.scalevp.com, jobs.generalcatalyst.com, jobs.insightpartners.com, jobs.revolution.com, jobs.khoslaventures.com, careers.redpoint.com | no directives (allowed; checked 2026-11-12). **api.getro.com is `Disallow: /`, so it is not used** |
| greylock.com | allowed. Content-Signal `ai-train=no, use=reference`. `/api/jobs/description/*` is bot-protected and not used |
| jobs.ashbyhq.com | disallows only `/api/`, `/b/`, `/meeting/` |
| boards.greenhouse.io | disallows only `/embed/` |
| jobs.lever.co | allowed |

## Consider (Sequoia, BVP, LSVP, Kleiner, GV, Battery, BCV, NEA)

1. `GET https://<host>/jobs` gives the session cookie and, in the page's `serverInitialData`, `"csrfToken"` and `"fixedBoard"` (board id, e.g. `sequoia-capital`, `bessemer-ventures`, `lightspeed`; read live, never hard-coded).
2. `POST https://<host>/api-boards/search-jobs` with `Cookie`, `X-CSRF-Token`, JSON body:
   ```json
   {"meta":{"size":25},"board":{"id":"<board id>","isParent":true},
    "query":{"titlePrefix":"test infrastructure","remoteOnly":true,"postedSince":"P14D"}}
   ```
   Without the cookie and token: `412 {"error":"INVALID_CSRF"}`. `titlePrefix` is a title phrase match.
3. Job fields: `title, companyName, companySlug, jobId, url (ATS), applyUrl, locations, normalizedLocations[{label}], remote, hybrid, salary{minValue,maxValue,currency{value},period{value}}, timeStamp`.

## Getro (Accel, Scale, General Catalyst, Insight, Revolution, Khosla, Redpoint)

Every Getro board uses the same markup; only the host differs (`GETRO_HOSTS` in `boards.ts`).

- `GET https://<host>/jobs?q=<text>&filter=<base64 JSON>`. Working filters: `{"work_mode":["remote"]}`, `{"searchable_locations":["United States"]}`.
- Results: `<script id="__NEXT_DATA__">` then `props.pageProps.initialState.jobs.found` (first 20, relevance order; page params are ignored). `q` matches any word, so the CLI keeps only titles containing the phrase.
- Fields: `title, slug, organization{name,slug}, locations[], searchableLocations[], workMode (defaults on_site), createdAt (unix s), url (ATS), compensation*Cents, compensationPeriod`.
- Detail: `GET /companies/<org.slug>/jobs/<slug>` then `__NEXT_DATA__` `jobs.currentJob` (`description` HTML, `locations` as objects with `name`).

## Greylock

- `GET https://greylock.com/jobs/portfolio-jobs/`: the RSC payload (`self.__next_f.push` chunks) embeds the 60 newest jobs as `{"id":"<64 hex>","title","companyName","applyUrl","createdAt","locations","normalizedLocations","workMode","salary{min,max,currency,period}"}`. No search or paging params.

## ATS detail pages

- **Ashby** `jobs.ashbyhq.com/<org>/<uuid>`: `window.__appData = {...};` (followed by more JS, so parse with a brace scanner), `posting.{title, locationName, publishedDate, descriptionHtml}`, `organization.name`.
- **Greenhouse** `boards.greenhouse.io/<org>/jobs/<id>`: server HTML; the CLI strips nav/header/footer/forms and converts the body.
- **Lever** `jobs.lever.co/<org>/<uuid>`: server HTML; same body conversion.
