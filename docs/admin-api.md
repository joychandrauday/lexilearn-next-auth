# OwlPrep Admin Data API (`growwithowl.com/api/admin/*`)

Secure HTTP API for daily production database updates by Muse (Noton) and Admin automation. Direct MongoDB connections from external automation are forbidden; all writes go through these endpoints.

## Authentication & Scopes

- **Header**: `x-owlprep-key: <SECRET>` (constant-time comparison via `crypto.timingSafeEqual`).
- **Environment variables**:
  - `OWL_PREP_ADMIN_KEY`: Full scope (`read`, `daily-write`, `content-write`, `admin`). Existing Secure Vault key — do not rotate without owner approval.
  - `OWL_PREP_MUSE_KEY` (optional): Muse-scoped key (`read`, `daily-write`, `content-write`) — cannot manage users, hard-delete records, or export unmasked PII.
  - `OWL_PREP_READ_KEY` (optional): Read-only (`read`).
- **Optional headers**:
  - `x-owlprep-actor`: e.g. `muse` (recorded in `adminAuditLogs` and triggers PII masking on `/api/admin/leads`).
  - `idempotency-key`: Unique string per logical write; replays return `{ ok: true, data, replayed: true }`. Reusing the same key with a different payload returns `409`.
- **Query params**:
  - `?dryRun=1`: Validates auth, scope, JSON, and Zod schema without writing to MongoDB.

## Response Envelope & Error Codes

Every endpoint returns:
```json
{ "ok": true, "data": { ... }, "error": null }
```
Errors:
- `400`: Zod validation failure `{ ok: false, data: null, error: { message, fields } }`
- `401`: Missing or invalid `x-owlprep-key`
- `403`: Insufficient scope for endpoint/action (e.g. `hard=1` without `admin` scope)
- `404`: Record not found
- `409`: `idempotency-key` reused with different payload
- `413`: Request body exceeds byte limit (512 KiB default, 2 MiB for `/api/admin/question-bank`)
- `429`: Rate limit exceeded (120 req/min per actor)

All writes (including `dryRun` and errors) are logged to MongoDB collection `adminAuditLogs`.

---

## Endpoints

### 1. Health — `GET /api/admin/health` (`read`)
Checks DB ping latency, last write timestamps per collection, and news cron state.

### 2. Daily Data — `/api/admin/daily-data` (`read` / `daily-write` / `admin`)
- `GET ?date=YYYY-MM-DD&type=...` or paginated list (`?type=post-log&page=1&limit=20`).
- `POST` upsert by `(date, type)`. Valid types: `today`, `capsule`, `pack`, `circular`, `post-log`, `daily10`.
- `DELETE ?date=YYYY-MM-DD&type=...`: Soft-delete (`status: "deleted"`). Pass `&hard=1` with `admin` scope for hard delete.
```json
{
  "date": "2026-12-18",
  "type": "post-log",
  "payload": { "syncedAt": "2026-12-18T17:20:00Z", "itemsCount": 8 }
}
```

### 3. Circulars — `/api/admin/circulars` (`read` / `daily-write` / `admin`)
- `GET ?page=1&limit=50&status=open&category=bank`
- `POST` upsert by `(org, noticeNo)`. Required: `org`, `post`, `noticeNo`, `vacancies`, `applyStart`, `applyEnd`, `sourceUrl`, `lastCheckedAt`. Setting `examDate` without `sourceUrl` is rejected.
- `PATCH` update `status`, `deadline`, `applyEnd`, `examDate`, `lastCheckedAt`.
- `DELETE ?id=...` soft-closes (`status: "closed"`); `&hard=1` requires `admin`.

### 4. News Archive — `/api/admin/news` (`read` / `daily-write`)
- `GET ?date=YYYY-MM-DD&page=1&limit=30`
- `POST` upsert by `sourceUrl`. Required: `title` (exact source headline), `source`, `sourceUrl`, `publishedAt`, `isAiSummary`, `type` (`news` | `opinion` | `treatise`), `category`, `summary`, `highYieldFacts[]`.
- Rejects `opinion` or `treatise` categorized under `national` or labelled `type: "news"` when URL contains `/opinion/` or `/onnoalo/`.

### 5. Feed Posts — `/api/admin/feed` (`read` / `content-write`)
- `GET ?status=pending|approved|rejected&type=exam_mcq&page=1&limit=25`
- `POST` create draft (`status: "pending"` default).
  - `exam_mcq` requires `mcqData` with **4 non-empty options**, `correctAnswer` matching one option, and `explanation`.
  - `vocab_card` requires `vocabData` with `word`, `meaning`, `exampleSentence`.
  - Engagement fields (`likes`, `bookmarks`, `viewsCount`) are rejected on write.
- `PATCH` approve/unpublish or fix `mcqData` / `vocabData`.

### 6. Daily-10 Sets — `/api/admin/daily-10` (`read` / `daily-write`)
- `GET ?date=YYYY-MM-DD` or paginated list.
- `POST` upsert 10-question set (`questions.length === 10`). Each question requires 4 options, `correctAnswer`, `explanation`, and `label: "py" | "practice"` (`"py"` requires `source`, `exam`, `year`).
- `PATCH` `{ date, status: "draft" | "published" | "deleted" }`.

### 6b. Live Scheduled Mocks — `/api/admin/live-mocks` (`read` / `daily-write` / `admin`)
- `GET ?id=&slug=&status=&page=1&limit=20` returns live mocks with participant counts and FB Page/Group announcement copy.
- `POST` schedule/publish a 20-question live mock (`title`, `examTrack`, `scheduledDate` YYYY-MM-DD Asia/Dhaka, `scheduledTime` HH:mm Asia/Dhaka, `durationMinutes`, `negativeMark`, `questionIds` or `autoPick: true`, `status: "draft"|"published"`). Syncs announcement data to `/api/admin/daily-data` (`type: "post-log"`).
- `PATCH` update schedule, title, or status (`draft` | `published` | `cancelled`).
- `DELETE ?id=|slug=[&hard=1]` cancels (`hard=1` requires `admin`).

### 6c. Editorial Quiz — `/api/admin/editorial-quiz` (`read` / `daily-write`)
- `GET ?date=YYYY-MM-DD` or paginated list with FB Page post link data.
- `POST` upsert 5-question quiz from editorial numbers (`date`, `questions.length === 5`, `unlockAt` defaults to next morning `06:00 Asia/Dhaka`). Syncs Page post data to `post-log`.
- `PATCH` `{ date, status?, unlockAt? }`.

### 6d. Weekly Written Practice — `/api/admin/weekly-written` (`read` / `daily-write`)
- `GET ?weekKey=YYYY-MM-DD` or paginated list.
- `POST` publish weekly focus-writing prompt (`weekKey?`, `title`, `promptBn`, `durationMinutes`, `modelAnswer`, `rubricItems?`, `status`).
- `PATCH` update weekly prompt status or content.

### 7. Question Bank — `/api/admin/question-bank` (`read` / `content-write`)
- `GET` returns single-source-of-truth counts (`totalPublished`, `bySubject`, `byTrack`). Add `?list=1&page=1&limit=25` for paginated items.
- `POST` batch import (`items[]`, max 200). Deduplicated by `sourceId` or sha256 content hash. PY items (`isPractice: false`) require `exam`, `year`, `sourceName`, `sourceUrl`.

### 8. Notes & Mock Metadata — `/api/admin/notes` (`read` / `content-write`)
- `GET ?status=draft|published&page=1&limit=50` (or `?type=mocks` for `TestSet` metadata).
- `POST` upsert `TopicNote` by `(topicKey, categorySlug)`.
- `PATCH` transition `draft -> published` or update `noteBn`, `tricks`, `traps`.

### 9. Exam Tricks — `/api/admin/exam-tricks` (`read` / `content-write`)
- `GET ?stream=bank|bcs|primary_ntrca&page=1&limit=25`
- `POST` / `PATCH` upsert `MathFormulaVault` by `(stream, topic)`. Validates balanced parentheses/braces `()[]{}` and normalizes plain-text math grouping.

### 10. Leads & Stats — `GET /api/admin/leads` (`read`)
- Returns `counts` (`totalUsers`, `totalSubscriberLeads`) and paginated recent leads.
- Emails and names are automatically masked when called with `OWL_PREP_MUSE_KEY` or `x-owlprep-actor: muse`.

### 11. OpenAPI Spec — `GET /api/admin/openapi` (`read`)
Returns OpenAPI 3.1 JSON spec.

### 12. Overview KPIs — `GET /api/admin/overview` (`read`)
Live counts only: users, subscriber leads, active newsletter subscribers, today's Daily-10 completions and average score, feed posts today (Asia/Dhaka), pending feedback, pending contributions, and 14-day signup/attempt trends.

### 13. Feedback Queue — `/api/admin/feedback` (`read` / `content-write`)
- `GET ?status=&type=&priority=&q=&page=&limit=` or `?id=<feedbackId>` for one request plus comments.
- `PATCH { id, status?, priority?, adminReply?, releaseUrl?, releaseNote?, customMessage?, comment? }`
- Status flow: `new → reviewing → planned → in-progress → done | rejected`. A status change creates an in-app notification and an email (logged in `email_log` even when no provider is configured).

### 14. Notifications — `/api/admin/notifications` (`read` / `admin`)
- `GET` recent in-app notifications, email log, unread counts and Bangla templates.
- `POST { mode: "single"|"segment"|"broadcast", email?, segment?, title, body, link?, sendEmail?, emailSubject? }`
- In-app goes to registered users; email goes to users, leads and active newsletter subscribers (max 200 per send).

### 15. Newsletter — `/api/admin/newsletter` (`read` / `content-write`, send/test needs `admin`)
- `GET ?resource=summary|subscribers|campaigns|deliveries&...`; subscribers support `export=csv`.
- `POST` actions: `import-subscribers`, `unsubscribe`, `resubscribe`, `campaign-create`, `campaign-update`, `campaign-schedule`, `campaign-cancel`, `campaign-test`, `campaign-send`, `campaign-process-due`.
- A campaign must be test-sent before it can be sent. Delivery attempts are written to `newsletterdeliveries` and `email_log`.

### 16. Users & Leads — `/api/admin/users` (`read` / `admin`)
- `GET ?kind=users|leads&q=&role=&page=&export=csv`
- `PATCH { email, role: "STUDENT"|"ADMIN" }` (the last admin cannot be demoted).
- Muse/read-key callers see masked emails and names.

### 17. Words — `/api/admin/words` (`read` / `content-write`)
- `GET ?q=&page=` recent vocabulary.
- `POST` add a verified word: `word`, `bangla`, optional `meaning`, `partOfSpeech`, `exam`, `examTags`, `mnemonic`, `example`, `synonyms`, `antonyms`, `verificationScore`.

### 18. Language (Idioms / GK) — `/api/admin/language` (`read` / `content-write` / `admin` for delete)
- `GET ?kind=idiom|gk&q=&page=`
- `POST` upsert (`kind`, plus idiom fields or economic-stat fields).
- `DELETE ?kind=&id=` (admin scope).

### 19. Settings — `/api/admin/settings` (`read` / `admin`)
- `GET` SEO/contact defaults, integration presence booleans (never values), env report (name/purpose/effective only), masked admin list and role matrix.
- `PUT { settings: { seo_default_title?, seo_default_description?, seo_keywords?, site_url?, support_email? } }`

### 20. Analytics & Audit
- `GET /api/admin/analytics` (`read`): first-party events, top events/paths, GA4 measurement id and link.
- `GET /api/admin/audit?actor=&endpoint=&ok=&page=` (`read`): paginated `adminAuditLogs`.
- `POST /api/events` (public, rate-limited, no PII): internal event capture used by `trackGa4Event`.

### 21. Email Inbox (IMAP) — `/api/admin/inbox` (`read` / `content-write`)
- `GET ?status=&q=&page=` or `?id=<mailId>`: synced inbound mail, status counts, IMAP config presence. Bodies are plain text; HTML is never rendered.
- `POST { action }`:
  - `sync` (`limit` max 50): fetch new INBOX messages by UID. Never marks mail read, never deletes it.
  - `mark` (`id`, `status: new|read|archived`).
  - `convert-feedback` (`id`): creates a FeedbackRequest and links it.
  - `reply` (`id`, `body`): sends via SMTP and stores the reply on the mail.
- Auto-processing on sync: explicit unsubscribe mail unsubscribes the sender; bounces are flagged; support/feedback subjects become feedback tickets; everything else stays `new`.
- `GET|POST /api/cron/inbox?limit=20` with `x-owlprep-key` for an external cron (counts only, no mailbox contents).
