# OwlPrep অ্যাডমিন সেটআপ — Joy Chandra Uday

অ্যাডমিন: **Joy Chandra Uday <joychandrauday@gmail.com>** (অনুমোদিত ৯ ডিসেম্বর ২০২৬)।
কোনো পাসওয়ার্ড এই রেপোতে লেখা নেই — পাসওয়ার্ড Joy নিজে সার্ভারে বসাবেন।

## ১. সার্ভারে যা বসাতে হবে (Hostinger VPS · PM2)

PM2 প্রসেসের Environment Variables বা `.env.production`-এ:

| ভেরিয়েবল | মান |
|---|---|
| `NEXT_PUBLIC_ADMIN_EMAILS` | `joychandrauday@gmail.com` |
| `ADMIN_EMAILS` | `joychandrauday@gmail.com` |
| `ADMIN_EMAIL` | `joychandrauday@gmail.com` |
| `ADMIN_PASSWORD` | Joy-এর নিজের পছন্দের শক্ত পাসওয়ার্ড (নিজে বসাবেন, কাউকে জানাবেন না) |

বসানোর পর **PM2 রিস্টার্ট** করতে হবে (`pm2 restart lexilearn`)।
লোকাল ডেভেলপমেন্টে `.env.local`-এ একই মানগুলো বসান (`.env.example` দেখুন)।

## ২. অ্যাডমিন হিসেবে কী কী করা যায়

### ক. কনটেন্ট কনট্রোল (Google সাইন-ইন)
- Google দিয়ে `joychandrauday@gmail.com` সাইন-ইন করলে কমিউনিটি শব্দ/রেকর্ডের
  edit/delete/add বোতাম দেখা যাবে। অন্য সাইন-ইন করা ইউজার শুধু নিজের
  রেকর্ডই এডিট/ডিলিট করতে পারে।
- মেকানিজম: `lib/config/admin.ts` → `isAdminEmail()` → `NEXT_PUBLIC_ADMIN_EMAILS`
  (ক্লায়েন্ট) বা `ADMIN_EMAILS` (সার্ভার) allowlist।

### খ. অ্যাডমিন প্যানেল (`/admin`)
- `/admin` খুলতে NextAuth সেশনে অ্যাডমিন হিসেবে লগইন থাকতে হবে —
  Google (`joychandrauday@gmail.com`) অথবা `/login`-এ ইমেইল + পাসওয়ার্ড
  (`ADMIN_EMAIL` + `ADMIN_PASSWORD`, অথবা ডেটাবেসে বদলানো পাসওয়ার্ড)।
- মেকানিজম: `proxy.ts` সেশন যাচাই করে; `/api/admin/auth`-এর পুরোনো টোকেন
  আর অ্যাক্সেস দেয় না।
- পাসওয়ার্ড বদলাতে: `POST /api/admin/change-password` (বর্তমান + নতুন পাসওয়ার্ড)।

### গ. প্রোফাইল রোল (ডেটাবেস)
- সিড স্ক্রিপ্ট (`~/workspace/owlprep-seed/seed-atlas.cjs`, ধাপ ৪) `userprofiles`
  কালেকশনে `joychandrauday@gmail.com`-এর প্রোফাইল `role: 'ADMIN'` হিসেবে upsert করে।
- NextAuth সেশনে এই রোল JWT-তে যায় (`lib/auth.ts`), তাই Google সাইন-ইন করা
  অ্যাকাউন্টটি সাইটজুড়ে অ্যাডমিন হিসেবে চেনা যায়।

## ৩. নিরাপত্তা — যা বদলানো হয়েছে (৯ ডিসেম্বর ২০২৬)

আগে `app/api/admin/auth` ও `change-password` রুটে হার্ডকোড করা ডিফল্ট ইমেইল
(`joyuday011@gmail.com`) ও পাসওয়ার্ড (`joyuday2026`, এমনকি `admin1234`
ব্যাকডোর) ছিল — পাবলিক রেপো পড়ে যে কেউ অ্যাডমিন লগইন করতে পারত।
এখন তা সরানো হয়েছে: `ADMIN_EMAIL` / `ADMIN_PASSWORD` env var না বসানো
থাকলে অ্যাডমিন লগইন ৫০৩ দিয়ে বন্ধ হয়ে যায় (fail-closed)। পুরোনো ডিফল্ট
ক্রেডেনশিয়াল আর কাজ করবে না — এটাই উদ্দেশ্য।

## ৪. অ্যাডমিন সুরক্ষা (২০ ডিসেম্বর ২০২৬ হালনাগাদ)

- `/admin` এবং `/api/admin/*` এখন `proxy.ts`-এ সেশন-ভিত্তিক অ্যাডমিন গার্ড দিয়ে সুরক্ষিত। অননুমোদিত ক্লায়েন্ট `/login?callbackUrl=/admin`-এ রিডাইরেক্ট হয়।
- Admin চেনার একটাই নিয়ম (`lib/config/admin.ts`): `ADMIN_EMAILS` allowlist (সার্ভারে আগে), অথবা সেশনে `role: ADMIN`। `NEXT_PUBLIC_ADMIN_EMAILS` শুধু ব্যাকওয়ার্ড কম্প্যাটিবিলিটির জন্য।
- সার্ভার কম্পোনেন্ট লেয়ার (`app/admin/layout.tsx`) ও হ্যান্ডলার-লেভেল `requireAdminSession()` ডিফেন্স-ইন-ডেপথ হিসেবে আছে; শুধু proxy-র উপর ভরসা করা হয় না।
- `/api/admin/auth`-এর পুরোনো base64 টোকেন আর কোনো অ্যাক্সেস দেয় না — অ্যাডমিন অ্যাক্সেস NextAuth সেশনের উপর নির্ভর করে।
- `x-owlprep-key` (Muse/Admin API) শুধু `docs/admin-api.md`-তে তালিকাভুক্ত রুটে চলে; অন্য `/api/admin` রুটে শুধু দিয়ে প্রবেশ করা যায় না।

## ৫. পরিবেশ ভেরিয়েবল — নাম ও উদ্দেশ্য

| নাম | উদ্দেশ্য | না থাকলে |
|---|---|---|
| `AUTH_SECRET` | NextAuth সেশন টোকেন সাইনিং | `NEXTAUTH_SECRET` ব্যবহৃত হয়; দুটোই না থাকলে অ্যাডমিন লগইন কাজ করবে না |
| `RESEND_API_KEY` | ইমেইল পাঠানো (Resend HTTPS) | SMTP কনফিগার থাকলে সেটি ব্যবহৃত হয়; নাহলে `email_log`-এ `skipped` |
| `IMAP_PASS` | ইনবক্স সিঙ্ক (IMAP) | `SMTP_PASS` ব্যবহৃত হয় (একই মেইল অ্যাকাউন্ট); দুটোই না থাকলে সিঙ্ক বন্ধ |
| `OWL_PREP_MUSE_KEY` | Muse-এর স্কোপড অ্যাডমিন API কী | Muse কী দিয়ে API কল করা যাবে না |
| `OWL_PREP_READ_KEY` | রিড-অনলি অ্যাডমিন API কী | রিড-অনলি কী দিয়ে API কল করা যাবে না |
| `TELEGRAM_BOT_TOKEN` | নতুন রেজিস্ট্রেশনের Telegram অ্যালার্ট | অ্যালার্ট পাঠানো হবে না |
| `TELEGRAM_CHAT_ID` | অ্যালার্ট কোন চ্যাট/চ্যানেলে যাবে | অ্যালার্ট পাঠানো হবে না |

`/admin/settings`-এ শুধু নাম ও সেট/নেই স্ট্যাটাস দেখা যায় — কোনো মান কখনো দেখানো হয় না।

### Telegram অ্যালার্ট সেটআপ

1. BotFather থেকে বট টোকেন নিন (টোকেন কোথাও পাবলিক করবেন না)।
2. আপনার বটকে একটি মেসেজ পাঠান, তারপর ব্রাউজারে `https://api.telegram.org/bot<TOKEN>/getUpdates` খুলে `chat.id` নিন।
3. সার্ভারের `.env.production`-এ `TELEGRAM_BOT_TOKEN` ও `TELEGRAM_CHAT_ID` বসিয়ে `pm2 restart lexilearn --update-env` দিন।

নতুন ইউজার নিবন্ধন হলে (ওয়েব, Google সাইন-আপ বা মোবাইল) অ্যাডমিন চ্যাটে ইমেইল, নাম, সোর্স ও সময়সহ বার্তা যাবে।
