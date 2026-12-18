# OwlPrep SEO & GA4 Analytics Configuration

## Environment Variables
- `NEXT_PUBLIC_GA_MEASUREMENT_ID`: GA4 Measurement ID (default in `app/layout.tsx`: `G-TDQG9VCCMB`).
- `NEXT_PUBLIC_GSC_VERIFICATION`: Google Search Console HTML meta verification token (`google-site-verification`).
- `NEXT_PUBLIC_BING_VERIFICATION`: Bing Webmaster Tools verification token (`msvalidate.01`, also served at `/BingSiteAuth.xml`).

## Tracked GA4 Events (`lib/analytics/ga4.ts`)
Events are dispatched via `window.gtag('event', name, params)` when `gtag` is loaded, and also recorded in `window.__owlprepEvents` for verification:
1. `daily10_start` — Fired on `/daily-10` when a guest or logged-in user loads the daily quiz set (`components/Daily10/Daily10Client.tsx`).
2. `daily10_complete` — Fired on `/daily-10` upon submitting answers (`score`, `total`).
3. `concept_answer` — Fired when a visitor answers an interactive Concept Lab question on `/` (`components/DynamicExamTeaser.tsx`).
4. `circular_view` — Fired on `/circulars/[id]` (`components/seo/CircularViewTracker.tsx`).
5. `lead_submit` — Fired when a visitor submits the email capture prompt (`components/Auth/SmartAuthPrompt.tsx`).
6. `signup` — Fired on `/login` registration (`app/login/page.tsx`).
7. `mock_start` — Fired when starting a test in `/tests/[slug]` (`components/prepare/TestPlayer.tsx`).
8. `mock_complete` — Fired upon completing a test in `/tests/[slug]` (`components/prepare/TestPlayer.tsx`).
