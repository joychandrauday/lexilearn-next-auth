# OwlPrep অ্যাডমিন সেটআপ — Joy Chandra Uday

অ্যাডমিন: **Joy Chandra Uday <joychandrauday@gmail.com>** (অনুমোদিত ৯ ডিসেম্বর ২০২৬)।
কোনো পাসওয়ার্ড এই রেপোতে লেখা নেই — পাসওয়ার্ড Joy নিজে Vercel-এ বসাবেন।

## ১. Vercel-এ যা বসাতে হবে (Production + Preview)

Vercel Dashboard → Project → Settings → Environment Variables:

| ভেরিয়েবল | মান |
|---|---|
| `NEXT_PUBLIC_ADMIN_EMAILS` | `joychandrauday@gmail.com` |
| `ADMIN_EMAILS` | `joychandrauday@gmail.com` |
| `ADMIN_EMAIL` | `joychandrauday@gmail.com` |
| `ADMIN_PASSWORD` | Joy-এর নিজের পছন্দের শক্ত পাসওয়ার্ড (নিজে বসাবেন, কাউকে জানাবেন না) |

বসানোর পর **Redeploy** করতে হবে (env var বদলালে নতুন deploy ছাড়া কার্যকর হয় না)।
লোকাল ডেভেলপমেন্টে `.env.local`-এ একই মানগুলো বসান (`.env.example` দেখুন)।

## ২. অ্যাডমিন হিসেবে কী কী করা যায়

### ক. কনটেন্ট কনট্রোল (Google সাইন-ইন)
- Google দিয়ে `joychandrauday@gmail.com` সাইন-ইন করলে কমিউনিটি শব্দ/রেকর্ডের
  edit/delete/add বোতাম দেখা যাবে। অন্য সাইন-ইন করা ইউজার শুধু নিজের
  রেকর্ডই এডিট/ডিলিট করতে পারে।
- মেকানিজম: `lib/config/admin.ts` → `isAdminEmail()` → `NEXT_PUBLIC_ADMIN_EMAILS`
  (ক্লায়েন্ট) বা `ADMIN_EMAILS` (সার্ভার) allowlist।

### খ. অ্যাডমিন প্যানেল (`/admin`)
- `/admin` খুলুন → অ্যাডমিন লগইন: ইমেইল `joychandrauday@gmail.com` +
  Vercel-এ বসানো `ADMIN_PASSWORD`।
- মেকানিজম: `POST /api/admin/auth` (ইমেইল + পাসওয়ার্ড যাচাই; DB-তে
  `adminsettings` কালেকশনে বদলানো পাসওয়ার্ড থাকলে সেটাই চলে)।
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

## ৪. এখনো খোলা সীমা (জানা থাকুক)

- `/admin` পেজ ও `/api/admin/*` রুটে সেশন-ভিত্তিক গার্ড নেই — অ্যাডমিন প্যানেল
  খোলা থাকলেও ভেতরের অ্যাকশনগুলো (stats/import/contributions) আলাদা করে
  যাচাই করে না। এটা পরের ধাপের কাজ; আপাতত অ্যাডমিন লগইন গেটটাই ভরসা।
- অ্যাডমিন লগইনের টোকেনটি সাধারণ base64 `email:timestamp` — শক্ত সেশন
  সিস্টেম নয়। শুধু Joy-এর ব্যবহারের জন্য যথেষ্ট; অন্য কাউকে অ্যাডমিন
  বানাতে হলে env allowlist-এ ইমেইল যোগ করাই যথেষ্ট, পাসওয়ার্ড শেয়ার করবেন না।
