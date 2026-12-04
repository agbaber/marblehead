# Proposal: a Marblehead take on the Westford Ledger

Status: proposal, awaiting Andrew's go-ahead before any build.
Reviewed: github.com/banquin/westford-ledger at commit `7f5ba78` (2026-12-04).
Credit: The Westford Ledger is built and published by Brendan Quinn, a Westford resident.

## 1. What the Westford Ledger is

A neutral, plain-language site about how Westford's town government works.
Pages:

- **Home**: masthead with Brendan's byline, a "Coming up in town government" list of dated events, the latest meeting notes, and a short note on where numbers come from.
- **Budget hub, "Understand Westford's budget in 4 steps"**: Basics (where the $155.9M comes from and goes, an animated flow diagram, statement view, Prop 2½ math, average home bill), Trends (inflation-adjusted, Chapter 70 erosion, levy growth), The Return (per-pupil spending vs MCAS rank, per-department cost vs output), The Decisions (FY28 gap, what's locked in, options, vote dates).
- **Meetings**: AI-written, labeled-unofficial notes per meeting with votes, filterable by board, each citing a WestfordCAT article, YouTube recording or town agenda.
- **Projects**: 24 tracked town projects (schools, roads, water, plans, websites) with a six-step stage (Proposed, Studying, Designing, Funded, Under way, Done), cost, funding route, next step, sources, linked meetings. Table and timeline views.
- **Government**: diagram of who elects/appoints whom, with member counts and terms.
- **Community**: Census demographics, households with an estimated property tax per household type, neighbor-town comparison.
- **Search** and a **Sources** page that defines three labels: *from the town*, *estimate*, *unofficial*.

### Stack and deploy

Plain static HTML, CSS and vanilla JavaScript. No framework, no build step,
no backend. Every figure lives in hand-edited JS data files
(`assets/data.js`, `meetings.js`, `projects.js`, `upcoming.js`, `trends-data.js`),
each entry pointing to a citation key in a shared `LEDGER.S` source table.
Deployed on Cloudflare Pages from `main` (build command none, output `/`),
with a `_headers` file for one-hour asset caching.

### How it gets its data

There are **no scrapers, APIs or pipelines in the repo.** Data is curated by
hand, with Claude Code doing most of the authoring (commit trailers show it).
A "Morning update" commit lands most days ("Select Board Nov 24 details from
WestfordCAT", "Dec 8 Tri-Board budget presentations"), and each push redeploys.

Sources it reads:

| Westford source | What it feeds |
|---|---|
| Town Agenda Center ("agenda with action taken") and News Flash on westfordma.gov | Meetings, Coming up |
| WestfordCAT news articles and YouTube recordings | Meetings, Projects |
| Town FY2027 Financial Model (Town Manager's recommended column) | Budget basics, Decisions |
| DOR Division of Local Services gateway (tax recap, levy) | Budget basics, Trends |
| DESE profiles and spending data, MCAS | The Return, Community |
| Census ACS, UMass Donahue Institute, FRED CPI | Community, Trends |
| Citizen Portal (AI summaries), used only when nothing else exists and labeled so | Meetings |

It does **not** track permits, despite permits being on the original list.

## 2. License: what reuse is allowed

**The repo has no license.** There is no LICENSE file and GitHub reports
none. Under default copyright that means all rights reserved: we can read
it and be inspired by it, but we may not copy its code, CSS, JavaScript or
written copy into our repo.

What is free to use regardless: ideas, page structure, feature concepts
(stage-tracked projects, a dated "coming up" list, three source labels),
and the facts themselves, which aren't copyrightable.

Recommendation: build from scratch in our own stack, inspired by the
Ledger, and credit Brendan by name with a link on the new page(s) and on
`about.html`. Separately, Andrew could ask Brendan whether he'd add an
open license (MIT for code would match ours). If he does, nothing in this
plan changes; we'd still build in our own Jekyll stack, but we could borrow
specific components (the timeline view, for example) with attribution.

## 3. Westford source to Marblehead equivalent

| Westford | Marblehead equivalent | Status |
|---|---|---|
| Town Agenda Center + News Flash | marbleheadma.gov (WordPress; agendas and minutes posted per board under `/category/...`) | Exists. Scraped today by `scripts/minutes/discover_*.mjs`. Returns **403 from this Hetzner box** (datacenter IP block), so any new scraper must be tested from GitHub Actions or a residential IP. |
| WestfordCAT recordings | MHTV on Vimeo (5 boards) + MPS YouTube | **Already built.** Daily `ingest-meetings.yml`, 467 transcripts, AI notes on `/meetings.html`, Monday digest email. Ahead of Westford. |
| WestfordCAT news articles | Marblehead Independent, Marblehead Current | Exist, secondary sources only (per our citation rule). Not scraped. |
| Official minutes | Select Board, School Committee, FinCom minutes | **Already built.** `data/minutes_manifest.csv`, 437 meetings since FY19. |
| Untelevised boards | LWV observer reports (289 PDFs, 15 boards) | Exists, public PDFs; not ingested. |
| Town Meeting warrants and votes | FinCom reports / warrants | **Partly built.** `data/town_meeting_warrant_articles.csv`: titles for 2016, 2019, 2021-2023, 2025, 2026. No vote outcomes or dollar amounts yet. |
| FY Financial Model | Proposed budget books, FY26 Excel, Open Budget, checkbook | **Already built and deeper** (`town-budget.html`, `schools-budget.html`, `departments.html`, daily checkbook). |
| DOR DLS, DESE, Census, CPI | Same state/federal sources | **Already built** (`explore.html`, 21 ACFRs, DESE CSVs). |
| Government diagram | `org-chart.html` from `_data/org_chart.yml` | **Already built.** |
| Projects tracker | Nothing unified. Pieces exist on separate pages: school buildings, Glover HVAC, Crocker dock, roads, override spend tracker, debt. | **Missing.** Highest-value gap. |
| Coming up (dated events) | Town calendar on marbleheadma.gov (403 from here), board agendas, MHTV schedule | **Missing.** Source exists; automated scraping is uncertain, curated entries are easy. |
| Budget "decisions" (next year's gap) | FY28 budget process, starting this winter | Missing as a page. Timing makes it a good follow-up, not MVP. |
| Permits | Building Department permits. I could not confirm a public permit search or open-data feed (marbleheadma.gov returns 403 from this box). | Not in the Westford Ledger either. Treat as **unverified / probably missing**; check from a home browser or via records request. Out of scope for MVP. |

The headline: marbleheaddata.org already has more data than the Westford
Ledger. What Brendan has that we don't is **packaging**: a projects
tracker that follows a thing from proposal to done, and a "what's coming
up" list that tells a resident when to show up.

## 4. Same repo or its own app

**Recommendation: build it inside the existing marblehead repo and site.**

- The data, pipelines, citation archive, CI, smoke tests and Cloudflare PR previews already live here. A separate app would either duplicate them or depend on them.
- The Ledger's main advantage is coherence. A second Marblehead site would split readers and fragment the "every number traces to a source" audit trail.
- Our stack (Jekyll + `_data/*.yml`) maps cleanly onto the Ledger's "data files + static pages" design, so nothing about the idea pushes toward a new stack.

The trade-off: a fresh standalone site would feel cleaner than adding pages
66 and 67 to a big site. The fix for that is navigation (link both new
pages from the homepage and the meetings page), not a second repo.

## 5. MVP (2-3 data sources)

1. **Projects tracker, `/projects.html`.** `_data/projects.yml`, one entry per project: stage (same six steps), category, cost and funding route, latest Town Meeting / ballot vote, next step with date, sources (primary first, per CLAUDE.md), and links to existing deep-dive pages and meeting transcripts. Table plus a simple stage filter. Seed with about 10-15 projects that already have sourced material in the repo (school buildings, Glover HVAC, Crocker dock, roads, override-funded positions, etc.). Sources: warrant articles CSV, minutes corpus, transcripts, existing pages.
2. **Coming up, on the homepage and `/meetings.html`.** `_data/upcoming.yml`, dated entries (board, what, where, source link), rendered as a short list that drops past dates at build time and is refreshed by the daily data builds. Curated by hand to start; a scraper is a follow-up once we confirm marbleheadma.gov is reachable from Actions.
3. **Stretch: cross-links.** Meeting cards and projects point at each other where a transcript discusses a tracked project.

Each new page credits Brendan: "Inspired by Brendan Quinn's Westford Ledger" with a link.

Deferred: FY28 decisions page, permits, LWV observer ingest, warrant vote outcomes.
