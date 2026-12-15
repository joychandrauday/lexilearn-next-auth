# Repeat Radar pack workflow (Joy / Muse)

Every Facebook hero pack must have a URL before it is posted.

## 1. Pack exists in the DB

Packs live in the `packs` collection (`lib/models/Pack.ts`). The first 10 packs
were seeded from the bank's PY export:

```powershell
node scripts/seed-packs.mjs          # idempotent: never overwrites an edited pack
node scripts/seed-packs.mjs --dry-run
```

A pack has:

- `slug` (unique, URL: `https://growwithowl.com/packs/<slug>`)
- `titleBn`, `descriptionBn`, `ogHeadline`
- `sourceIds` — QuestionBankItem `sourceId`s in display order
- `groupVersionCount` — how many items the Facebook group post shows (60%)

Rules:

- Only questions with `isPublished: true` (cross-checked, non-cancelled) are
  rendered on the site, even if a pack lists more.
- Never claim "বারবার এসেছে" unless the question is in
  `reports/repeats.jsonl` / `py-tag-export.jsonl`.
- The exam + year tag line only lists cross-checked occurrences.

## 2. Facebook post (60%)

- Group version: first `groupVersionCount` cards, answers **not** in the open
  (answers in the last card or first comment).
- Caption stays minimal; the full link goes in the rotating website comment:

  `পুরো প্যাক + উত্তর: https://growwithowl.com/packs/<slug>`

## 3. Site landing page (100%)

`/packs/<slug>` shows every published question in the pack with:

- interactive options (answer checked server-side, revealed after answering)
- real exam + year tags
- repeat badge (`রিপিট: N বার`) and `ভিন্নভাবে এসেছে` for variant groups
- next-pack CTA and the Daily 10 CTA

## 4. Share preview

OG image: `https://growwithowl.com/api/og/pack/<slug>?size=og` (1200×630 link
preview) or `?size=fb` (1080×1350 post image). Bangla headline, teal/gold,
footer `growwithowl.com/packs/<slug>` + "উত্তর পেজে" matching the real format.

## 5. After posting

Track the pack in the funnel sheet: post URL, pack slug, group/page, date.
If a question in the pack is later unpublished (conflict found), the site
silently drops it from the pack — no broken page, no wrong answer.
