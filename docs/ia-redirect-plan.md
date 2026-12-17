# Phase 5 — Information Architecture Consolidation & 301 Redirect Table

Date: 18 Dec 2026  
Scope: `growwithowl.com` (OwlPrep Next.js App Router)

## 1. Canonical Hub Structure (6 Top-Level Hubs)

| Hub | Canonical Root | Purpose | Indexable |
|---|---|---|---|
| **Prepare** | `/prepare` | Exam categories, blueprints, topic notes, verified PYQs, full mocks | Yes |
| **Daily Practice** | `/daily-10` | Shared daily 10-question set, streak, leaderboard | Yes |
| **Question Bank** | `/question-bank` | Searchable verified previous-year question bank | Yes |
| **Vocabulary & Bangla** | `/words`, `/bangla` | Vocabulary drills, flashcards, বাগধারা, শব্দ উৎস, spelling, cloze | Yes |
| **Feed & Current Affairs** | `/feed`, `/daily-capsule`, `/news-archive`, `/circulars` | Micro-capsules, editorial digest, newspaper archive, verified job circulars | Yes |
| **Personal Workspace** | `/dashboard`, `/planner`, `/notebook`, `/mistakes`, `/profile`, `/my-words` | User-specific study plan, notes, mistake review, saved words | No (`noindex`, excluded from sitemap) |

## 2. Active & Planned 301 / 308 Permanent Redirect Table

| Legacy / Alias Source | Canonical Destination | Status | Reason |
|---|---|---|---|
| `/bangla/bagdhhara` | `/bangla/baghdhara` | **Active (308 in `next.config.mjs`)** | Legacy spelling typo from earlier sitemap/links |
| `/bank-ad-60/dashboard` | `/bank-ad-60` | **Active (308 in `next.config.mjs`)** | Duplicate overview alias; `/bank-ad-60` is canonical |
| `/high-frequency-333` | `/words?list=hf-333` (or keep gated, `noindex`) | Hold until unified `/words` filter ships | Currently auth-gated; already excluded from `sitemap.ts` |
| `/quiz` | `/prepare` (or keep as quick-drill alias) | Keep active until nav consolidates | Linked from `/daily-capsule` and user bookmarks |
| `/mock-test` | `/prepare` | Keep active; cross-link to `/prepare` mocks | Generic 50-question practice mock; exam-specific mocks live under `/prepare/[category]` |
| `/today` | `/daily-capsule` (or keep `/today/[date]` archive) | Keep active; `sitemap.ts` excludes future dates | Daily briefing route used by `TodayBanner` |
| `/packs` | `/prepare` | Keep active; treat as curated study-pack collection | Has standalone `/packs/[slug]` landing pages |
| `/add` | `/words` (modal) or keep for signed-in contributors | Keep active (`noindex`) | Personal/contributor word-add utility |

## 3. Sitemap & Indexing Rules

- **Included in `app/sitemap.ts`**: Public, content-bearing routes with verified DB data (`/`, `/prepare`, `/prepare/[category]`, `/prepare/[category]/[topic]`, `/daily-10`, `/question-bank`, `/feed`, `/words`, `/bangla/*`, `/math`, `/circulars`, `/daily-capsule`, `/news-archive`, `/packs/[slug]`, `/about`, `/privacy`, `/terms`).
- **Excluded from `app/sitemap.ts`**: Personal/auth routes (`/dashboard`, `/profile`, `/my-words`, `/notebook`, `/mistakes`, `/planner`, `/login`, `/admin`, `/add`, `/high-frequency-333`) and any future `/today/YYYY-MM-DD` dates.
- **Redirect Implementation Rule**: Every retired or consolidated route MUST get a `permanent: true` entry in `next.config.mjs` `redirects()` before its page file is removed, and all internal `<Link>` references must be updated in the same commit.
