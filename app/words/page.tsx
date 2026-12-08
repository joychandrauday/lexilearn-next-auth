import { Suspense } from "react";
import LoadingSkeleton from "../../components/LoadingSkeleton";
import Words from "../../components/Word/Words";

export default function Page() {
    return (
        <Suspense fallback={<div className="mx-auto max-w-4xl px-4 py-10"><LoadingSkeleton rows={4} label="শব্দভান্ডার লোড হচ্ছে..." /></div>}>
            <Words />
        </Suspense>
    );
}
