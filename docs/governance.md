# Phase 7 — OwlPrep Engineering & Content Governance

Date: 18 Dec 2026  
Applies to: `lexilearn-next-auth` (`growwithowl.com`)

## 1. Data & Claim Integrity (Zero Invented Data)

1. **No hardcoded counts in UI**: Public counts (words, বাগধারা, PYQs, mock sets, circulars) must come from live DB queries or cached server aggregates, never hardcoded strings.
2. **Official source requirement for circulars & exam blueprints**:
   - Every `Circular` document must carry a verified official `sourceUrl` and `lastCheckedAt`.
   - Never fabricate an exam date, vacancy count, or deadline. If an official exam date has not been announced, leave `examDate` unset and display "পরীক্ষার তারিখ ঘোষিত হয়নি" / omit it.
3. **Timezone standard**: All dates, countdowns ("দিন বাকি"), daily streaks, and daily sets use **`Asia/Dhaka` (UTC+6)** calendar dates (`en-CA` formatting), never raw UTC `toISOString().split('T')[0]`.
4. **No fake social proof**: Never seed synthetic leaderboard champions, fake likes/bookmarks, or unverified accuracy claims (e.g., "৯৯% verified").
5. **Feed quality gate**: Every public `FeedPost` served by `/api/feed` must have a renderable body (`exam_mcq` requires non-empty `mcqData.question` + `mcqData.options`; `vocab_card`/`daily_editorial` requires `vocabData`; `micro_lesson` requires substantive content). Never render blank cards.

## 2. Database Safety & Production Write Guard

1. **Separate dev and prod databases**: Local `.env.local` must point to a non-production database. Production URI lives only in Vercel env / restricted ops files.
2. **Mandatory write guard**: Every script that mutates MongoDB must call `assertProdAccess()` from `scripts/lib/prod-guard.mjs`:
   - Refuses production DB (`test_db_l2`) writes unless `CONFIRM_PROD=1` is explicitly passed.
   - Refuses unless a durable backup exists under `/home/joy/backups/owlprep/<timestamp>/` (not `/tmp`), is < 24h old, and covers every collection the script touches.
3. **Session-derived identity**: All user write APIs (`/api/user/*`, `/api/feed/*`, `/api/words/*`, `/api/bangla/*`) must derive identity from `auth()` (NextAuth session), never from a client-supplied `email` or `role` field. Admin routes (`/admin`, `/api/admin/*` except login) are gated in `proxy.ts`.

## 3. Design System & Theme Discipline

1. **Single colour source**: All UI must use the flat light design tokens defined in `styles/globals.css` and `tailwind.config.ts` (`bg-white`, `bg-cream`, `bg-primary`, `bg-primary-dark`, `bg-primary-tint`, `text-ink`, `text-muted`, `border-line`, `bg-warning-bg`, `text-warning-text`, `text-success`, `text-danger`).
2. **No dark-navy hero/page shells** on public or student routes unless explicitly approved as a focus mode.
3. **One page per commit for theme conversions**: Each page's theme refactor must be isolated in its own commit so regressions can be reverted cleanly without affecting other routes.
4. **Register consistency**: Use polite **আপনি** register consistently across public guidance, auth prompts, and planner/profile UI.
5. **Accessibility floor**:
   - Minimum 4.5:1 text contrast (WCAG AA).
   - Minimum 24×24px touch target & spacing for interactive controls (including carousel/teaser dots).
   - Respect `prefers-reduced-motion: reduce` and preserve `:focus-visible` outlines.

## 4. Performance & Release Verification Gates

Before promoting any pass to `growwithowl.com`:

| Gate | Target / Requirement |
|---|---|
| Typecheck & Build | `npx tsc --noEmit` and `npm run build` exit 0 |
| Mobile PSI / Lighthouse Performance | ≥ 95 on `/`, `/daily-10`, `/question-bank`, `/prepare` |
| LCP (Mobile) | ≤ 1.5s on landing & core hubs |
| CLS (Mobile) | ≤ 0.01 (ideal 0.00) |
| Accessibility | ≥ 93 (target 100) on `/` and core routes |
| Code-splitting | Heavy below-the-fold / modal widgets (`AIChatBot`, `SmartAuthPrompt`) loaded on demand, not during initial paint |
| Live evidence | Production curl checks + headless browser screenshots (desktop + 390px mobile) verified on `growwithowl.com` |
