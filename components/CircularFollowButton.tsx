'use client';

import React, { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Bell, BellOff } from 'lucide-react';
import { toast } from 'sonner';

interface ChannelsState {
  inApp: boolean;
  email: boolean;
  telegram: boolean;
  telegramLinked?: boolean;
}

export default function CircularFollowButton({
  circularId,
  showChannels = false,
}: {
  circularId: string;
  showChannels?: boolean;
}) {
  const { status } = useSession();
  const [followed, setFollowed] = useState(false);
  const [channels, setChannels] = useState<ChannelsState>({
    inApp: true,
    email: false,
    telegram: false,
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status !== 'authenticated') return;
    fetch('/api/circulars/follow')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && Array.isArray(json.followedIds)) {
          setFollowed(json.followedIds.includes(circularId));
          if (json.channels) setChannels(json.channels);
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
        if (json.channels) setChannels(json.channels);
        toast.success(
          next
            ? 'আপনি এই সার্কুলারের ডেডলাইন, ফল ও প্রবেশপত্রের অ্যালার্ট পাবেন'
            : 'সার্কুলার অনুসরণ বাতিল করা হয়েছে'
        );
      }
    } catch {
      toast.error('আপডেট করা যায়নি, আবার চেষ্টা করুন');
    } finally {
      setBusy(false);
    }
  };

  const toggleChannel = async (key: 'inApp' | 'email' | 'telegram') => {
    if (status !== 'authenticated' || busy) return;
    const nextVal = !channels[key];
    setChannels((prev) => ({ ...prev, [key]: nextVal }));
    try {
      const res = await fetch('/api/circulars/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          alertOptIn: true,
          channels: { [key]: nextVal },
        }),
      });
      const json = await res.json().catch(() => null);
      if (json?.channels) setChannels(json.channels);
      toast.success('অ্যালার্ট মাধ্যম আপডেট হয়েছে');
    } catch {
      setChannels((prev) => ({ ...prev, [key]: !nextVal }));
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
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

      {showChannels && followed && status === 'authenticated' && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
          {(
            [
              { key: 'inApp', label: 'ইন-অ্যাপ' },
              { key: 'email', label: 'ইমেইল' },
              { key: 'telegram', label: 'টেলিগ্রাম' },
            ] as const
          ).map((ch) => (
            <button
              key={ch.key}
              type="button"
              onClick={() => void toggleChannel(ch.key)}
              className={`rounded-full border px-2 py-0.5 cursor-pointer transition ${
                channels[ch.key]
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-stone-200 bg-white text-stone-500'
              }`}
            >
              {channels[ch.key] ? '✓ ' : ''}
              {ch.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
