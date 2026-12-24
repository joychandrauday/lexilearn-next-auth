'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildFacebookUtmLink,
  FacebookMedium,
  FacebookPostType,
  POST_TYPE_TARGETS,
} from '../../../lib/analytics/utm';

const bnDate = (v: string) =>
  new Intl.DateTimeFormat('bn-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'short', timeStyle: 'short' }).format(new Date(v));

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [utmPostType, setUtmPostType] = useState<FacebookPostType>('daily10');
  const [utmMedium, setUtmMedium] = useState<FacebookMedium>('page');
  const [utmDate, setUtmDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [utmTopic, setUtmTopic] = useState(POST_TYPE_TARGETS.daily10.defaultTopic);
  const [utmPath, setUtmPath] = useState(POST_TYPE_TARGETS.daily10.defaultPath);
  const [copiedUtm, setCopiedUtm] = useState(false);

  const generatedUtmUrl = useMemo(
    () =>
      buildFacebookUtmLink({
        postType: utmPostType,
        medium: utmMedium,
        date: utmDate,
        topicSlug: utmTopic,
        customPath: utmPath,
      }),
    [utmPostType, utmMedium, utmDate, utmTopic, utmPath]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/analytics');
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'লোড করা যায়নি');
      setData(json.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-black text-slate-900">অ্যানালিটিক্স</h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            প্রথম-পক্ষের ইভেন্ট (৩০ দিন) · GA4 মেজারমেন্ট আইডি: <code>{data?.gaMeasurementId || '—'}</code>
          </p>
        </div>
        <a href={data?.gaUrl || 'https://analytics.google.com/'} target="_blank" rel="noreferrer" className="rounded-xl border border-[#0F766E] bg-white px-4 py-2 text-xs font-bold text-[#0F766E]">
          GA4 খুলুন ↗
        </a>
      </header>

      {loading && <div className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100" />)}</div>}
      {!loading && error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error} <button onClick={load} className="font-bold underline">আবার</button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-[11px] font-bold text-slate-400">আজকের DAU (লগইন)</span>
              <div className="text-2xl font-black text-[#0F766E]">{data.kpis?.dauLoggedIn ?? 0}</div>
              <span className="text-[10px] text-slate-400">সেশন: {data.kpis?.dauSessions ?? 0}</span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-[11px] font-bold text-slate-400">রিটার্নিং D1</span>
              <div className="text-2xl font-black text-slate-900">
                {data.kpis?.d1?.rate === null || data.kpis?.d1?.rate === undefined ? '—' : `${data.kpis.d1.rate}%`}
              </div>
              <span className="text-[10px] text-slate-400">
                {data.kpis?.d1?.returned ?? 0}/{data.kpis?.d1?.cohort ?? 0} জন
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-[11px] font-bold text-slate-400">রিটার্নিং D7</span>
              <div className="text-2xl font-black text-slate-900">
                {data.kpis?.d7?.rate === null || data.kpis?.d7?.rate === undefined ? '—' : `${data.kpis.d7.rate}%`}
              </div>
              <span className="text-[10px] text-slate-400">
                {data.kpis?.d7?.returned ?? 0}/{data.kpis?.d7?.cohort ?? 0} জন
              </span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-[11px] font-bold text-slate-400">৩০ দিনের ইভেন্ট</span>
              <div className="text-2xl font-black text-slate-900">{data.totals?.last30Days ?? 0}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-[11px] font-bold text-slate-400">আজকের ইভেন্ট</span>
              <div className="text-2xl font-black text-[#0F766E]">{data.totals?.today ?? 0}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="text-[11px] font-bold text-slate-400">ইউনিক ইভেন্ট নাম</span>
              <div className="text-2xl font-black text-[#B8860B]">{data.totals?.distinctEvents ?? 0}</div>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="m-0 text-sm font-black text-slate-900">দৈনিক ইভেন্ট</h2>
            {data.byDay.length === 0 ? (
              <p className="mt-2 text-xs text-slate-400">এখনো কোনো ইভেন্ট রেকর্ড হয়নি</p>
            ) : (
              <div className="mt-3 flex h-32 items-end gap-1">
                {data.byDay.map((d: any) => {
                  const max = Math.max(1, ...data.byDay.map((x: any) => x.count));
                  return (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${d.date}: ${d.count}`}>
                      <div className="w-full rounded-t bg-[#0F766E]" style={{ height: `${Math.max(3, Math.round((d.count / max) * 104))}px` }} />
                      <span className="text-[8px] text-slate-400">{d.date.slice(8)}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="m-0 text-sm font-black text-slate-900">সেরা ইভেন্ট</h2>
              <ul className="m-0 mt-2 list-none space-y-1.5 p-0 text-xs">
                {data.topEvents.length === 0 && <li className="text-slate-400">কোনো ডেটা নেই</li>}
                {data.topEvents.map((e: any) => (
                  <li key={e.name} className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <span className="font-mono text-slate-700">{e.name}</span><strong>{e.count}</strong>
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="m-0 text-sm font-black text-slate-900">সেরা পেজ</h2>
              <ul className="m-0 mt-2 list-none space-y-1.5 p-0 text-xs">
                {data.topPaths.length === 0 && <li className="text-slate-400">কোনো ডেটা নেই</li>}
                {data.topPaths.map((p: any) => (
                  <li key={p.path} className="flex justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <span className="truncate text-slate-700">{p.path}</span><strong>{p.count}</strong>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="m-0 text-sm font-black text-slate-900">Facebook ডিপ-লিংক UTM জেনারেটর</h2>
                <p className="m-0 text-[11px] text-slate-500">
                  পোস্টের ধরন অনুযায়ী সঠিক ডিপ-লিংক তৈরি করুন (জেনেরিক হোম/পেপার লিংক এড়িয়ে চলুন)।
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(generatedUtmUrl);
                  setCopiedUtm(true);
                  setTimeout(() => setCopiedUtm(false), 2000);
                }}
                className="rounded-xl bg-[#0F766E] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {copiedUtm ? 'কপি হয়েছে ✓' : 'UTM লিংক কপি করুন'}
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
              <label className="space-y-1">
                <span className="font-bold text-slate-600 block">পোস্টের ধরন</span>
                <select
                  value={utmPostType}
                  onChange={(e) => {
                    const next = e.target.value as FacebookPostType;
                    setUtmPostType(next);
                    setUtmPath(POST_TYPE_TARGETS[next].defaultPath);
                    setUtmTopic(POST_TYPE_TARGETS[next].defaultTopic);
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-bold text-slate-800 bg-slate-50"
                >
                  {(Object.keys(POST_TYPE_TARGETS) as FacebookPostType[]).map((k) => (
                    <option key={k} value={k}>
                      {POST_TYPE_TARGETS[k].labelBn}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600 block">মাধ্যম (utm_medium)</span>
                <select
                  value={utmMedium}
                  onChange={(e) => setUtmMedium(e.target.value as FacebookMedium)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-bold text-slate-800 bg-slate-50"
                >
                  <option value="page">page</option>
                  <option value="group">group</option>
                  <option value="reel">reel</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600 block">তারিখ</span>
                <input
                  type="date"
                  value={utmDate}
                  onChange={(e) => setUtmDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-slate-800 bg-slate-50"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600 block">টপিক স্লাগ (utm_content)</span>
                <input
                  type="text"
                  value={utmTopic}
                  onChange={(e) => setUtmTopic(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-slate-800 bg-slate-50"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="font-bold text-slate-600 block">ডিপ-লিংক পাথ</span>
              <input
                type="text"
                value={utmPath}
                onChange={(e) => setUtmPath(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-slate-800 bg-slate-50"
              />
            </label>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 font-mono text-[11px] text-slate-700 break-all">
              {generatedUtmUrl}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="m-0 text-sm font-black text-slate-900">সাম্প্রতিক ইভেন্ট</h2>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="text-[10px] uppercase text-slate-400"><tr><th className="py-1.5">ইভেন্ট</th><th>পাথ</th><th>সময়</th></tr></thead>
                <tbody>
                  {data.recent.map((r: any) => (
                    <tr key={r._id} className="border-t border-slate-100">
                      <td className="py-1.5 font-mono text-slate-700">{r.name}</td>
                      <td className="text-slate-500">{r.path || '—'}</td>
                      <td className="text-slate-400">{bnDate(r.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
