import { Suspense } from "react";
import type { Metadata } from "next";
import FlashCards from "../../components/Word/FlashCards";
import { buildCanonicalAlternates } from "../../lib/seo/metadata";

export const metadata: Metadata = {
  title: 'স্মার্ট রিভিশন কার্ড — SM-2 স্পেসড রিপিটেশন ফ্ল্যাশকার্ড প্র্যাকটিস',
  description:
    'স্পেসড রিপিটেশন (SM-2) কার্ডে শব্দভাণ্ডার রিভিশন করুন — পরীক্ষা অনুযায়ী ফিল্টার করে বিসিএস ও ব্যাংক প্রস্তুতির জন্য প্রতিদিনের ঝালাই।',
  alternates: buildCanonicalAlternates('/flashcards'),
};
export default function Page() {
    return (
        <Suspense fallback={<div className="p-10 text-center">Loading...</div>}>
            <FlashCards />
        </Suspense>
    );
}
