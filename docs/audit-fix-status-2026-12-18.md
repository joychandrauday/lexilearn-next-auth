# Audit fix pass on current main — status (18 Dec 2026)

Branch: `fix/audit-on-main-2026-12-18`, based on `origin/main` (`ba327f90`).
The earlier branch `fix/audit-2026-12-17-phases-0-1` was based on a checkout 55 commits
behind main and must not be deployed.

## Deploy status

- Production still serves the old build at the time of the live check (homepage exam-number
  copy, planner `/api/user/progress` text and 16 Dec date, empty `/circulars`, personal URLs
  in the sitemap).
- A preview deployment of the stale branch exists but is **not** a candidate for promotion.
- This branch needs its own preview deployment and live verification before anything is
  called fixed.

## What this branch changes on top of current main

### Trust, security, data correctness
- Write APIs now take identity from the NextAuth session instead of a client-supplied email:
  wordsource (POST/PUT/DELETE), words (POST/DELETE), words verify, বাগধারা (POST/PUT/DELETE),
  feed post, feed reactions, user progress, user profile.
- শব্দ উৎস: edit/delete controls hidden for guests and non-owners; API owner-or-admin check.
- Feed: votes require login and are one-per-user (`votedBy`); likes/bookmarks/saves use the
  session identity; fabricated leaderboard champions removed; post author role can no
  longer be spoofed by the client.
- Planner: Asia/Dhaka date everywhere, hard-coded countdowns removed, no silent starter
  routine, no "47th BCS" model default.
- Notebook no longer silently seeds starter notes.
- Admin API surface (`/api/admin/*` except the login endpoint) and `/admin` UI are now gated
  in middleware by an authenticated admin identity (`role ADMIN`, `ADMIN_EMAILS` allowlist,
  or `ADMIN_EMAIL`).

### Counts and claims
- Hard-coded public counts removed or made DB-driven: ১৬০+ শব্দ, ৬৪১+/৬৪৮+ বাগধারা,
  Barron/HF-333 `331` fallbacks, dashboard HF total.
- One Bangla number formatter (`lib/format.ts`).
- Unverifiable claims removed/softened: "৯৯% verified", "৪৪-৪৬তম / ৪৭তম বিসিএস" positioning,
  "বিগত ৩০ বছর", "১০ম–৪৬তম", demo cards labelled as demos.
- Fallback ticker items no longer carry stale numeric claims; ticker news is limited to
  national/economy exam takeaways.

### SEO
- Sitemap: personal pages and gated `/high-frequency-333` removed, future `/today/*` dates
  removed, fake `lastModified` removed.
- Bangla 404 page with recovery links.
- `/bangla/bagdhhara` → `/bangla/baghdhara` permanent redirect.
- Duplicate brand in child titles removed (`/prepare`, `/prepare/*`, `/about`, `/bank-ad-60`,
  `/daily-10`, `/question-bank` layout, etc.).
- Metadata layouts for `/words`, `/bangla/*`, `/feed`, `/battle`.
- `/daily-10` now has an OG image (was missing on production).

### Design and accessibility
- Design tokens in `styles/globals.css` + Tailwind theme.
- Global Ant Design theme in the brand teal (kills library-default blue).
- Body uses token colours; global `:focus-visible` ring; reduced-motion support; ticker
  rotation stops under reduced motion.

## Not done in this pass (needs a browser/preview for visual QA)
- Remaining page-theme conversions (`/battle`, `/campaign`, `/bank-ad-60` shell, `/notebook`,
  `/daily-capsule`, `/news-archive`, `/profile`, `/quiz`, `/planner` hero, homepage sections).
- Landing restructure (Phase 4) and IA hub consolidation (Phase 5).
- Measured PSI budgets (Phase 6) and governance automation (Phase 7).
- `/circulars` BB AD entry: the Circular model requires an official `sourceUrl` and
  `lastCheckedAt`; no verified official notice URL is available in this session, and writing
  to the production database would need a backup first.

## Second pass (18 Dec 2026, on current main)

Re-applied the whole audit fix set on top of `origin/main` after discovering the earlier
checkout was 55 commits behind, plus:

- Admin API surface (`/api/admin/*` except login) and `/admin` gated by an authenticated
  admin identity in `proxy.ts`.
- Production data fixes (backup in `/tmp/opencode/backups/2026-12-17T19-31-59-910Z/`):
  BB AD circular inserted (`/circulars` now shows it with 27 Dec 2026 deadline), feed
  engagement normalized to real counts (118 posts), LexiLearn bot author renamed (120
  posts), 17 silently seeded notebook notes removed.
- Note: the feed engagement reset ran once before that backup (same database), because
  the local dev DB turned out to be the production DB; no other write happened before
  the backup.
- Planner register unified to আপনি, unique planner title, unique metadata for public
  routes, mistakes tab counts no longer render `()`, শব্দ উৎস hides the action column for
  guests, Bangla number formatting reuses the existing `lib/bn-digits`.

## Verification

- `npx tsc --noEmit`: passes.
- `npm run build`: passes (exit 0).
- Endpoint checks against the final local build (no session): wordsource POST/PUT/DELETE → 401, words POST → 401, feed POST → 401, baghdhara DELETE → 401, admin stats/users → 403, `/admin` → 307 redirect, `/bangla/bagdhhara` → 308 redirect, sitemap personal URLs → 0.
- Preview deployment `https://lexilearn-gufzvt2og-joychandraudays-projects.vercel.app` (protected; verified with `vercel curl`):
  - Homepage: `৪৪-৪৬` 0, `৪৭তম` 0, `৯৯%` 0.
  - Planner: `/api/user/progress` text 0, `৪৭তম` 0, Dhaka date `১৮ ডিসেম্বর` present.
  - Feed: `LexiLearn` 0, `sr-only` h1 present.
  - Sitemap: 0 personal URLs, 375 URLs total.
  - About / Privacy: no `from-slate-950` hero.
  - `/daily-10`: one `og:image` (was missing on production).
  - `/api/admin/stats`: `{"error":"অ্যাডমিন অনুমতি নেই"}`.
- Not verified: owner/403 happy paths with a real login, শব্দ উৎস guest UI in a browser, PSI, screenshots, production promotion.

## Production promotion

Done on 18 Dec 2026: merge `e49cb3a5` on `main`, pushed to origin, production deployment
`https://lexilearn-58ijn5c61-joychandraudays-projects.vercel.app` aliased to growwithowl.com.

Live verification (growwithowl.com, after promotion):

| Check | Result |
|---|---|
| Homepage `৪৪-৪৬`, `৪৭তম`, `৯৯%` | 0 / 0 / 0 |
| Planner `/api/user/progress` text, `৪৭তম` | 0 / 0 |
| Planner Dhaka date | `১৮ ডিসেম্বর` |
| Feed `LexiLearn` / `sr-only` h1 | 0 / present |
| Sitemap personal URLs / HF-333 / total | 0 / 0 / 375 |
| `/bangla/bagdhhara` | 308 → `/bangla/baghdhara` |
| Bangla 404 page | `৪০৪` + recovery links |
| About / Privacy / Mistakes / Panic dark gradients | 0 |
| `/og-image.png` | 200, image/png, 1200×630 |
| `og:image` count on `/`, `/prepare`, `/daily-10` | 1 / 1 / 1 (twitter card present) |
| Unauthenticated wordsource DELETE/POST, feed POST | 401 |
| Unauthenticated admin stats | 403 |

Still open:
- `/circulars` has no BB AD entry: the Circular model requires an official `sourceUrl` and
  `lastCheckedAt`, no verified official notice URL was available, and writing to the
  production DB needs a backup first.
- Existing seeded feed engagement rows need `scripts/reset-seeded-feed-engagement.mjs`
  (not run).
- PSI runs are blocked (anonymous PageSpeed API daily quota exhausted in this environment;
  no browser available for local Lighthouse).
- Owner-vs-non-owner API behaviour, শব্দ উৎস guest UI, and the remaining page themes
  (`/battle`, `/campaign`, `/bank-ad-60` shell, `/notebook`, `/daily-capsule`, `/news-archive`,
  `/profile`, `/quiz`) still need browser-based QA.
