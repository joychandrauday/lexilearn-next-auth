'use client';

import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Bell, BellOff } from 'lucide-react';
import { toast } from 'sonner';

export default function CircularFollowButton({ circularId }: { circularId: string }) {
  const { status } = useSession();
  const [followed, setFollowed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/circulars/follow')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.followedIds)) {
          setFollowed(json.followedIds.includes(circularId));
        }
      })
      .catch(() => {});
  }, [status, circularId]);

  const toggle = async () => {
    if (status !== 'authenticated') {
      toast.info('সার্কুলার অ্যালার্ট পেতে অনুগ্রহ করে লগইন করুন');
      return;
    }
    setBusy(true);
    try {
      const next = !followed;
      const res = await fetch('/api/circulars/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ circularId, follow: next }),
      });
      const json = await res.json().catch(() => null);
      if (json?.success) {
        setFollowed(next);
        toast.success(
          next
            ? 'আপনি এই সার্কুলারের ডেডলাইন অ্যালার্ট পাবেন'
            : 'সার্কুলার অনুসরণ বাতিল করা হয়েছে'
        );
      }
    } catch {
      toast.error('আপডেট করা যায়নি, আবার চেষ্টা করুন');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={toggle}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold cursor-pointer transition ${
        followed
          ? 'border-[#0B5A54] bg-[#0B5A54] text-white'
          : 'border-[#C5A880] bg-white text-[#1A2E2A] hover:border-[#0B5A54]'
      }`}
    >
      {followed ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
      {followed ? 'অনুসরণ করছেন' : 'অ্যালার্ট নিন'}
    </button>
  );
}
