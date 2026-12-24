# Facebook UTM & Deep-Link Routing Convention

All outbound links shared on Facebook (Page posts, Groups, Reels, Comments) **must** use the following UTM convention and route directly to the matching deep page (never generic `/` or `/papers` unless the post is specifically about them).

## 1. UTM Parameter Format

| Parameter | Allowed Values | Example |
| :--- | :--- | :--- |
| `utm_source` | Always `facebook` | `facebook` |
| `utm_medium` | `page` \| `group` \| `reel` | `page` |
| `utm_campaign` | `<post-type>-<YYYY-MM-DD>` | `daily10-2026-12-25` |
| `utm_content` | `<topic-slug>` (lowercase kebab-case) | `bb-ad-focus-writing` |

## 2. Deep-Link Target Map (Post Type -> Landing Route)

| Post Type (`postType`) | Target Route | H1 / First-Screen Continuity |
| :--- | :--- | :--- |
| `daily10` | `/daily-10` | "আজকের ১০" + immediate Q1 |
| `topic-note` | `/prepare/<category>/<subject>?topic=<topic-slug>` | Subject & topic notes |
| `bb-ad` | `/prepare/bb-ad` (or `/bank-ad-60`) | "বাংলাদেশ ব্যাংক সহকারী পরিচালক (BB AD) প্রস্তুতি" |
| `focus-writing` | `/focus-writing` | "Focus Writing Studio" |
| `circular` | `/circulars` (or `/circulars/<id>`) | "সার্কুলার ও শেষ তারিখ" / specific circular title |
| `words` | `/words` | "শব্দভাণ্ডার" |
| `question-bank` | `/question-bank` | "প্রশ্নব্যাংক" |

> **Rule:** Never link a topic-specific Facebook post to `/` or `/papers` generic. The landing page H1 and first screen must match the topic promised in the Facebook post.

## 3. Sample Generated Links

- **Daily-10 (Page post):**
  `https://growwithowl.com/daily-10?utm_source=facebook&utm_medium=page&utm_campaign=daily10-2026-12-25&utm_content=daily-set`
- **BB AD Hub (Group post):**
  `https://growwithowl.com/prepare/bb-ad?utm_source=facebook&utm_medium=group&utm_campaign=bb-ad-2026-12-25&utm_content=bb-ad-syllabus`
- **Focus Writing (Reel):**
  `https://growwithowl.com/focus-writing?utm_source=facebook&utm_medium=reel&utm_campaign=focus-writing-2026-12-25&utm_content=editorial-banking`
- **Circular Alert (Page post):**
  `https://growwithowl.com/circulars?utm_source=facebook&utm_medium=page&utm_campaign=circular-2026-12-25&utm_content=govt-job-deadlines`
