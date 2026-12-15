'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { toBnDigits } from '../../lib/bn-digits';

interface Entry {
  displayName: string;
  netScore: number;
  correct: number;
  wrong: number;
  timeSeconds: number;
}

/** Opt-in leaderboard for one mock set. Only users who choose to show a name appear. */
export default function LeaderboardPanel({ setSlug }: { setSlug: string }) {
  const { data: session } = useSession();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/tests/${encodeURIComponent(setSlug)}/leaderboard`);
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) setEntries(json.entries || []);
    } catch {
      /* silent: leaderboard is a bonus, never blocks the result */
    } finally {
      setLoaded(true);
    }
  }, [setSlug]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/tests/${encodeURIComponent(setSlug)}/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: name.trim() }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error || 'সেভ করা যায়নি');
      toast.success(name.trim() ? 'লিডারবোর্ডে তোমার নাম দেখানো হবে' : 'লিডারবোর্ড থেকে নাম সরানো হয়েছে');
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5">
      <h2 className="m-0 text-base font-black text-slate-900">এই সেটের লিডারবোর্ড</h2>
      <p className="m-0 mt-1 text-xs text-slate-500 leading-relaxed">
        শুধু যারা নিজের নাম দেখাতে চেয়েছে, তাদের নামই এখানে আসে।
      </p>

      {loaded && entries.length === 0 ? (
        <p className="m-0 mt-3 text-sm text-slate-500">এখনো কেউ নাম দেখায়নি — প্রথমজন তুমি হতে পারো।</p>
      ) : (
        <ol className="m-0 mt-3 p-0 list-none space-y-1.5">
          {entries.map((e, i) => (
            <li key={`${e.displayName}-${i}`} className="flex items-center justify-between gap-3 text-sm border-b border-slate-100 pb-1.5 last:border-0">
              <span className="font-bold text-slate-800">
                <span className="text-slate-400 font-black mr-2">{toBnDigits(i + 1)}.</span>
                {e.displayName}
              </span>
              <span className="text-slate-600 text-xs sm:text-sm">
                নেট স্কোর <strong className="text-slate-900">{toBnDigits(e.netScore)}</strong> · সঠিক {toBnDigits(e.correct)} · ভুল{' '}
                {toBnDigits(e.wrong)}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-4 pt-3 border-t border-slate-100">
        {session?.user?.email ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 40))}
              placeholder="লিডারবোর্ডে যে নাম দেখাতে চাও"
              className="flex-1 min-w-[180px] rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              aria-label="লিডারবোর্ডে দেখানোর নাম"
            />
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-black px-4 py-2 disabled:opacity-60"
            >
              {saving ? 'সেভ হচ্ছে…' : 'নাম দেখাও'}
            </button>
            {name.trim() && (
              <button type="button" onClick={() => { setName(''); }} className="text-xs font-bold text-slate-500 hover:underline">
                নাম সরাও
              </button>
            )}
          </div>
        ) : (
          <p className="m-0 text-xs text-slate-500">
            <Link href={`/login?callbackUrl=${encodeURIComponent(`/tests/${setSlug}`)}`} className="font-bold text-[#0F766E] hover:underline">
              লগইন করো
            </Link>{' '}
            — টেস্ট শেষ করে নিজের নাম লিডারবোর্ডে দেখাতে পারবে।
          </p>
        )}
      </div>
    </section>
  );
}
