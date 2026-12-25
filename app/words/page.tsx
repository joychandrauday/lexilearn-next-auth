import { Suspense } from "react";
import LoadingSkeleton from "../../components/LoadingSkeleton";
import Words from "../../components/Word/Words";
import DailyVocabFlashcards from "../../components/Word/DailyVocabFlashcards";
import WinnerNextSteps from "../../components/seo/WinnerNextSteps";

export default function Page() {
    return (
        <>
            <DailyVocabFlashcards />
            <Suspense
                fallback={
                    <div className="mx-auto max-w-4xl px-4 py-10">
                        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight mb-4">
                            ভোকাবুলারি কোষ ও অনুশীলন
                        </h1>
                        <LoadingSkeleton rows={4} label="শব্দভান্ডার লোড হচ্ছে..." />
                    </div>
                }
            >
                <Words />
            </Suspense>
            <div className="mx-auto max-w-6xl px-4 pb-12">
                <WinnerNextSteps
                    title="শব্দভাণ্ডার অনুশীলনের পরের ধাপ"
                    primaryCta={{ label: 'Synonym & Antonym নোট পড়ুন', href: '/prepare/bcs/english?topic=synonym-antonym' }}
                    secondaryCta={{ label: 'আজকের Daily-10 দিন', href: '/daily-10' }}
                    relatedTopics={[
                        {
                            label: 'Synonym ও Antonym নোট',
                            desc: 'বিসিএস ও ব্যাংক পরীক্ষায় আসা গুরুত্বপূর্ণ সমার্থক ও বিপরীত শব্দ।',
                            href: '/prepare/bcs/english?topic=synonym-antonym',
                        },
                        {
                            label: 'আজকের Daily-10',
                            desc: 'প্রতিদিনের ১০টি প্রশ্নে শব্দ ও গ্রামার যাচাই করুন।',
                            href: '/daily-10',
                        },
                        {
                            label: 'High-Frequency 333',
                            desc: 'সবচেয়ে বেশি আসা ৩৩৩টি ইংরেজি শব্দের মাস্টারি ব্যাচ।',
                            href: '/high-frequency-333',
                        },
                    ]}
                />
            </div>
        </>
    );
}
