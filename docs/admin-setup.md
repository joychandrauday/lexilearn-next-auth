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

## ?. ?????? ????????? � ??? ? ????????

| ??? | ???????? | ?? ????? |
|---|---|---|
| `AUTH_SECRET` | NextAuth ???? ????? ?????? | `NEXTAUTH_SECRET` ??????? ???; ????? ?? ????? ???????? ???? ??? ???? ?? |
| `RESEND_API_KEY` | ????? ?????? (Resend HTTPS) | SMTP ??????? ????? ???? ??????? ???; ????? `email_log`-? `skipped` |
| `IMAP_PASS` | ?????? ????? (IMAP) | `SMTP_PASS` ??????? ??? (??? ???? ??????????); ????? ?? ????? ????? ???? |
| `OWL_PREP_MUSE_KEY` | Muse-?? ?????? ???????? API ?? | Muse ?? ????? API ?? ??? ???? ?? |
| `OWL_PREP_READ_KEY` | ???-???? ???????? API ?? | ???-???? ?? ????? API ?? ??? ???? ?? |

`/admin/settings`-? ???? ??? ? ???/??? ????????? ???? ???? � ???? ??? ???? ?????? ??? ???
