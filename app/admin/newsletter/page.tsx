'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

const SEGMENTS = [
  { value: 'all', label: 'সব গ্রাহক' },
  { value: 'bcs', label: 'বিসিএস' },
  { value: 'bank', label: 'ব্যাংক' },
  { value: 'primary', label: 'প্রাইমারি' },
  { value: 'ntrca', label: 'এনটিআরসিএ' },
  { value: 'other', label: 'অন্যান্য' },
];

const bnDate = (v: string) =>
  v ? new Intl.DateTimeFormat('bn-BD', { timeZone: 'Asia/Dhaka', dateStyle: 'short', timeStyle: 'short' }).format(new Date(v)) : '—';

interface Campaign {
  _id?: string;
  title: string;
  subject: string;
  preheader: string;
  htmlBody: string;
  textBody: string;
  segment: string;
  status?: string;
  scheduledAt?: string | null;
  sentAt?: string | null;
  testSentAt?: string | null;
  recipientCount?: number;
  sentCount?: number;
  failedCount?: number;
  createdAt?: string;
}

const EMPTY_CAMPAIGN: Campaign = {
  title: '',
  subject: '',
  preheader: '',
  htmlBody: '',
  textBody: '',
  segment: 'all',
};

export default function AdminNewsletterPage() {
  const [tab, setTab] = useState<'subscribers' | 'campaigns'>('subscribers');
  const [summary, setSummary] = useState<any>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [summaryError, setSummaryError] = useState('');

  // subscribers
  const [subs, setSubs] = useState<any[]>([]);
  const [subCounts, setSubCounts] = useState<Record<string, number>>({});
  const [subPagination, setSubPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [subPage, setSubPage] = useState(1);
  const [subStatus, setSubStatus] = useState('all');
  const [subSegment, setSubSegment] = useState('all');
  const [subQ, setSubQ] = useState('');
  const [subsLoading, setSubsLoading] = useState(false);
  const [subsError, setSubsError] = useState('');

  // import
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importSegments, setImportSegments] = useState<string>('bcs');
  const [importing, setImporting] = useState(false);

  // campaigns
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [draft, setDraft] = useState<Campaign>({ ...EMPTY_CAMPAIGN });
  const [saving, setSaving] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [deliveries, setDeliveries] = useState<any[]>([]);
  const [deliveryCampaign, setDeliveryCampaign] = useState<string>('');
  const [deliveriesLoading, setDeliveriesLoading] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    setSummaryError('');
    try {
      const res = await fetch('/api/admin/newsletter');
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'লোড করা যায়নি');
      setSummary(json.data);
      setCampaigns(json.data?.campaigns || []);
    } catch (e: any) {
      setSummaryError(e.message);
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  const loadSubs = useCallback(async () => {
    setSubsLoading(true);
    setSubsError('');
    try {
      const params = new URLSearchParams({
        resource: 'subscribers',
        page: String(subPage),
        limit: '25',
        status: subStatus,
        segment: subSegment,
        q: subQ,
      });
      const res = await fetch(`/api/admin/newsletter?${params}`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'লোড করা যায়নি');
      setSubs(json.data?.items || []);
      setSubCounts(json.data?.statusCounts || {});
      setSubPagination(json.data?.pagination || { page: 1, total: 0, totalPages: 1 });
    } catch (e: any) {
      setSubs([]);
      setSubsError(e.message);
    } finally {
      setSubsLoading(false);
    }
  }, [subPage, subStatus, subSegment, subQ]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);
  useEffect(() => {
    loadSubs();
  }, [loadSubs]);

  const post = async (payload: Record<string, any>) => {
    const res = await fetch('/api/admin/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error?.message || json?.error || 'অ্যাকশন ব্যর্থ হয়েছে');
    return json.data;
  };

  const doImport = async () => {
    setImporting(true);
    try {
      const result = await post({
        action: 'import-subscribers',
        text: importText,
        segments: importSegments ? [importSegments] : [],
        source: 'admin-import',
      });
      toast.success(`ইম্পোর্ট: ${result.parsed}টি পাওয়া গেছে, নতুন ${result.inserted}টি, আপডেট ${result.updated}টি`);
      setImportOpen(false);
      setImportText('');
      loadSubs();
      loadSummary();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setImporting(false);
    }
  };

  const toggleUnsub = async (row: any) => {
    try {
      const action = row.status === 'active' ? 'unsubscribe' : 'resubscribe';
      const result = await post({ action, email: row.email });
      toast.success(result.status === 'unsubscribed' ? 'আনসাবস্ক্রাইব হয়েছে' : 'আবার সক্রিয় হয়েছে');
      if (result.unsubscribeUrl) await navigator.clipboard.writeText(result.unsubscribeUrl).catch(() => {});
      loadSubs();
      loadSummary();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const exportSubs = () => {
    const params = new URLSearchParams({
      resource: 'subscribers',
      export: 'csv',
      status: subStatus,
      segment: subSegment,
      q: subQ,
    });
    window.location.href = `/api/admin/newsletter?${params}`;
  };

  const applyTemplate = (key: string) => {
    const t = (summary?.templates || []).find((x: any) => x.key === key);
    if (!t) return;
    setDraft((d) => ({ ...d, subject: t.subject, preheader: t.preheader, htmlBody: t.htmlBody }));
  };

  const saveCampaign = async () => {
    setSaving(true);
    try {
      const result = await post({
        action: draft._id ? 'campaign-update' : 'campaign-create',
        ...draft,
      });
      toast.success('ক্যাম্পেইন সেভ হয়েছে');
      setDraft({ ...EMPTY_CAMPAIGN, _id: result._id, status: result.status });
      loadSummary();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const campaignAction = async (action: string, id: string, extra: Record<string, any> = {}) => {
    try {
      const result = await post({ action, id, ...extra });
      toast.success(
        action === 'campaign-test'
          ? `টেস্ট ইমেইল: ${result.mail?.status}${result.mail?.error ? ` (${result.mail.error})` : ''}`
          : action === 'campaign-send' || action === 'campaign-process-due'
            ? 'প্রেরণ প্রসেস হয়েছে — ডেলিভারি লগ দেখুন'
            : 'সম্পন্ন'
      );
      loadSummary();
      if (deliveryCampaign === id) loadDeliveries(id);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const loadDeliveries = async (id: string) => {
    setDeliveryCampaign(id);
    setDeliveriesLoading(true);
    try {
      const res = await fetch(`/api/admin/newsletter?resource=deliveries&campaignId=${id}`);
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'লোড করা যায়নি');
      setDeliveries(json.data?.items || []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setDeliveriesLoading(false);
    }
  };

  const counts = summary?.counts || { total: 0, active: 0, unsubscribed: 0 };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-black text-slate-900">নিউজলেটার</h1>
          <p className="m-0 mt-1 text-sm text-slate-500">
            {loadingSummary
              ? 'লোড হচ্ছে…'
              : `মোট ${counts.total} · সক্রিয় ${counts.active} · আনসাবস্ক্রাইব ${counts.unsubscribed}`}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={exportSubs} className="rounded-xl border border-[#0F766E] bg-white px-4 py-2 text-xs font-bold text-[#0F766E]">CSV এক্সপোর্ট</button>
          <button type="button" onClick={() => setImportOpen((v) => !v)} className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white">ইমপোর্ট</button>
        </div>
      </header>

      {summary?.mail && !summary.mail.configured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          ইমেইল প্রোভাইডার কনফিগার নেই — পাঠানোর চেষ্টা লগ হবে কিন্তু ডেলিভারি হবে না। প্রয়োজন: {summary.mail.needs.join(', ')}
        </div>
      )}

      {importOpen && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="m-0 text-sm font-black text-slate-900">সাবস্ক্রাইবার ইমপোর্ট</h2>
          <p className="m-0 mt-1 text-[11px] text-slate-500">কমা, সেমিকোলন বা নতুন লাইনে আলাদা করা ইমেইল পেস্ট করুন (সর্বোচ্চ ৫০০০)।</p>
          <textarea rows={5} value={importText} onChange={(e) => setImportText(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" placeholder="a@example.com, b@example.com" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <select value={importSegments} onChange={(e) => setImportSegments(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs">
              {SEGMENTS.filter((s) => s.value !== 'all').map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <button type="button" onClick={doImport} disabled={importing || !importText.trim()} className="rounded-xl bg-[#0F766E] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50">
              {importing ? 'ইমপোর্ট হচ্ছে…' : 'ইমপোর্ট করুন'}
            </button>
          </div>
        </section>
      )}

      <div className="flex gap-2">
        {(['subscribers', 'campaigns'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`rounded-xl px-4 py-2 text-xs font-bold ${tab === t ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>
            {t === 'subscribers' ? 'সাবস্ক্রাইবার' : 'ক্যাম্পেইন'}
          </button>
        ))}
        <button type="button" onClick={loadSummary} className="ml-auto text-xs font-bold text-[#0F766E]">রিফ্রেশ</button>
      </div>

      {loadingSummary && <div className="h-16 animate-pulse rounded-2xl bg-slate-100" />}
      {!loadingSummary && summaryError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{summaryError}</div>
      )}

      {tab === 'subscribers' && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3">
            <select value={subStatus} onChange={(e) => { setSubStatus(e.target.value); setSubPage(1); }} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs">
              <option value="all">সব স্ট্যাটাস</option>
              <option value="active">সক্রিয় ({subCounts.active || 0})</option>
              <option value="unsubscribed">আনসাবস্ক্রাইব ({subCounts.unsubscribed || 0})</option>
            </select>
            <select value={subSegment} onChange={(e) => { setSubSegment(e.target.value); setSubPage(1); }} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs">
              <option value="all">সব সেগমেন্ট</option>
              {SEGMENTS.filter((s) => s.value !== 'all').map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <input value={subQ} onChange={(e) => setSubQ(e.target.value)} placeholder="ইমেইল / নাম / সোর্স…" className="min-w-[200px] flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs" />
            <button type="button" onClick={loadSubs} className="rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-bold text-white">খুঁজুন</button>
          </div>

          {subsLoading && <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-11 animate-pulse rounded-xl bg-slate-100" />)}</div>}
          {!subsLoading && subsError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{subsError} <button onClick={loadSubs} className="font-bold underline">আবার</button></div>
          )}
          {!subsLoading && !subsError && subs.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">কোনো সাবস্ক্রাইবার নেই</div>
          )}

          {!subsLoading && !subsError && subs.length > 0 && (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-400">
                  <tr><th className="px-4 py-3">ইমেইল</th><th className="px-4 py-3">সেগমেন্ট</th><th className="px-4 py-3">সোর্স</th><th className="px-4 py-3">স্ট্যাটাস</th><th className="px-4 py-3">তারিখ</th><th className="px-4 py-3"></th></tr>
                </thead>
                <tbody>
                  {subs.map((s) => (
                    <tr key={s.email} className="border-b border-slate-100 last:border-0">
                      <td className="px-4 py-2.5 font-bold text-slate-800">{s.email}</td>
                      <td className="px-4 py-2.5 text-slate-500">{s.segments || '—'}</td>
                      <td className="px-4 py-2.5 text-slate-500">{s.source || '—'}</td>
                      <td className="px-4 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${s.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>{s.status}</span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">{bnDate(s.subscribedAt)}</td>
                      <td className="px-4 py-2.5">
                        <button type="button" onClick={() => toggleUnsub(s)} className="rounded-lg border border-slate-300 px-2 py-1 text-[10px] font-bold text-slate-600">
                          {s.status === 'active' ? 'আনসাবস্ক্রাইব' : 'আবার সক্রিয়'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {subPagination.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 text-xs">
              <button type="button" disabled={subPage <= 1} onClick={() => setSubPage((p) => p - 1)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold disabled:opacity-40">আগের</button>
              <span className="font-semibold text-slate-500">পৃষ্ঠা {subPage} / {subPagination.totalPages}</span>
              <button type="button" disabled={subPage >= subPagination.totalPages} onClick={() => setSubPage((p) => p + 1)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-bold disabled:opacity-40">পরের</button>
            </div>
          )}
        </section>
      )}

      {tab === 'campaigns' && (
        <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <h2 className="m-0 text-sm font-black text-slate-900">{draft._id ? 'ক্যাম্পেইন এডিট' : 'নতুন ক্যাম্পেইন'}</h2>

            <label className="mt-3 block text-[11px] font-black text-slate-600">টেমপ্লেট
              <select onChange={(e) => applyTemplate(e.target.value)} defaultValue="" className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
                <option value="">নিজে লিখব</option>
                {(summary?.templates || []).map((t: any) => <option key={t.key} value={t.key}>{t.label}</option>)}
              </select>
            </label>
            <label className="mt-2 block text-[11px] font-black text-slate-600">শিরোনাম
              <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            </label>
            <label className="mt-2 block text-[11px] font-black text-slate-600">ইমেইল বিষয়
              <input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            </label>
            <label className="mt-2 block text-[11px] font-black text-slate-600">প্রিহেডার
              <input value={draft.preheader} onChange={(e) => setDraft({ ...draft, preheader: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            </label>
            <label className="mt-2 block text-[11px] font-black text-slate-600">সেগমেন্ট
              <select value={draft.segment} onChange={(e) => setDraft({ ...draft, segment: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs">
                {SEGMENTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
            <label className="mt-2 block text-[11px] font-black text-slate-600">HTML বডি
              <textarea rows={10} value={draft.htmlBody} onChange={(e) => setDraft({ ...draft, htmlBody: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-[11px]" />
            </label>

            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={saveCampaign} disabled={saving} className="rounded-xl bg-[#0F766E] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{saving ? 'সেভ হচ্ছে…' : 'ড্রাফট সেভ'}</button>
              {draft._id && (
                <>
                  <button type="button" onClick={() => campaignAction('campaign-test', draft._id!)} className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-600">টেস্ট সেন্ড</button>
                  <button type="button" onClick={() => campaignAction('campaign-send', draft._id!)} className="rounded-xl border border-[#0F766E] px-3 py-2 text-xs font-bold text-[#0F766E]">এখনই পাঠান</button>
                  <button type="button" onClick={() => campaignAction('campaign-cancel', draft._id!)} className="rounded-xl border border-rose-300 px-3 py-2 text-xs font-bold text-rose-600">বাতিল</button>
                </>
              )}
            </div>
            {draft._id && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs" />
                <button type="button" disabled={!scheduleAt} onClick={() => campaignAction('campaign-schedule', draft._id!, { scheduledAt: new Date(scheduleAt).toISOString() })} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-600 disabled:opacity-50">শিডিউল</button>
                <button type="button" onClick={() => campaignAction('campaign-process-due', '')} className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-600">ডিউ কিউ প্রসেস</button>
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="m-0 text-sm font-black text-slate-900">সাম্প্রতিক ক্যাম্পেইন</h2>
            {campaigns.length === 0 && <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">কোনো ক্যাম্পেইন নেই</div>}
            {campaigns.map((c) => (
              <article key={c._id} className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="m-0 truncate text-xs font-black text-slate-800">{c.title}</p>
                    <p className="m-0 mt-0.5 truncate text-[10px] text-slate-400">{c.subject} · {c.segment}</p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                    c.status === 'sent' ? 'bg-emerald-100 text-emerald-800' : c.status === 'scheduled' ? 'bg-amber-100 text-amber-800' : c.status === 'sending' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-600'
                  }`}>{c.status}</span>
                </div>
                <p className="m-0 mt-1 text-[10px] text-slate-400">
                  প্রাপক {c.recipientCount || 0} · পাঠানো {c.sentCount || 0} · ব্যর্থ {c.failedCount || 0} · {bnDate(c.createdAt || '')}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => setDraft({ ...EMPTY_CAMPAIGN, ...c })} className="rounded-lg border border-slate-300 px-2 py-1 text-[10px] font-bold text-slate-600">এডিট</button>
                  <button type="button" onClick={() => loadDeliveries(c._id!)} className="rounded-lg border border-slate-300 px-2 py-1 text-[10px] font-bold text-slate-600">ডেলিভারি লগ</button>
                  {c.status === 'scheduled' && (
                    <button type="button" onClick={() => campaignAction('campaign-send', c._id!)} className="rounded-lg border border-[#0F766E] px-2 py-1 text-[10px] font-bold text-[#0F766E]">পাঠান</button>
                  )}
                </div>
              </article>
            ))}

            {deliveryCampaign && (
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <h3 className="m-0 text-xs font-black text-slate-800">ডেলিভারি লগ</h3>
                {deliveriesLoading && <div className="mt-2 h-10 animate-pulse rounded bg-slate-100" />}
                {!deliveriesLoading && deliveries.length === 0 && <p className="m-0 mt-1 text-[11px] text-slate-400">কোনো ডেলিভারি নেই</p>}
                <ul className="m-0 mt-2 list-none space-y-1 p-0 text-[11px]">
                  {deliveries.map((d) => (
                    <li key={d._id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5">
                      <span className="truncate text-slate-700">{d.email}</span>
                      <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${d.status === 'sent' ? 'bg-emerald-100 text-emerald-800' : d.status === 'failed' ? 'bg-rose-100 text-rose-800' : 'bg-slate-200 text-slate-600'}`}>{d.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
