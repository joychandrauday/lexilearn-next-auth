'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

const FIELDS: Array<{ key: string; label: string; long?: boolean }> = [
  { key: 'seo_default_title', label: 'ডিফল্ট SEO শিরোনাম' },
  { key: 'seo_default_description', label: 'ডিফল্ট SEO বর্ণনা', long: true },
  { key: 'seo_keywords', label: 'কীওয়ার্ড (কমা দিয়ে)', long: true },
  { key: 'site_url', label: 'সাইট URL' },
  { key: 'support_email', label: 'সাপোর্ট ইমেইল' },
];

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [integrations, setIntegrations] = useState<Array<{ name: string; configured: boolean }>>([]);
  const [envReport, setEnvReport] = useState<Array<{ name: string; present: boolean; effective: boolean; fallback: string; purpose: string }>>([]);
  const [admins, setAdmins] = useState<string[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [mail, setMail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/settings');
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'লোড করা যায়নি');
      setSettings(json.data?.settings || {});
      setIntegrations(json.data?.integrations || []);
      setEnvReport(json.data?.envReport || []);
      setAdmins(json.data?.admins || []);
      setRoles(json.data?.roles || []);
      setMail(json.data?.mail || null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message || json?.error || 'সেভ হয়নি');
      toast.success('সেটিংস সেভ হয়েছে');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <header>
        <h1 className="m-0 text-2xl font-black text-slate-900">সেটিংস</h1>
        <p className="m-0 mt-1 text-sm text-slate-500">SEO ডিফল্ট, রোল/অনুমতি ও ইন্টিগ্রেশন স্ট্যাটাস (কোনো কী-এর মান কখনো দেখানো হয় না)।</p>
      </header>

      {loading && <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />}
      {!loading && error && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}

      {!loading && !error && (
        <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="m-0 text-sm font-black text-slate-900">SEO ও যোগাযোগ</h2>
            <div className="mt-3 space-y-3">
              {FIELDS.map((f) => (
                <label key={f.key} className="block text-[11px] font-black text-slate-600">
                  {f.label}
                  {f.long ? (
                    <textarea
                      rows={3}
                      value={settings[f.key] || ''}
                      onChange={(e) => setSettings((p) => ({ ...p, [f.key]: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-normal text-slate-800"
                    />
                  ) : (
                    <input
                      value={settings[f.key] || ''}
                      onChange={(e) => setSettings((p) => ({ ...p, [f.key]: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-normal text-slate-800"
                    />
                  )}
                </label>
              ))}
            </div>
            <button type="button" onClick={save} disabled={saving} className="mt-4 rounded-xl bg-[#0F766E] px-5 py-2 text-xs font-bold text-white disabled:opacity-50">
              {saving ? 'সেভ হচ্ছে…' : 'সেভ করুন'}
            </button>
          </section>

          <div className="space-y-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="m-0 text-sm font-black text-slate-900">রোল ও অনুমতি</h2>
              <div className="mt-2 space-y-2">
                {roles.map((r) => (
                  <div key={r.role} className="rounded-xl bg-slate-50 p-3">
                    <strong className="text-xs text-slate-800">{r.role}</strong>
                    <ul className="m-0 mt-1 list-disc pl-4 text-[11px] text-slate-600">
                      {r.permissions.map((p: string) => <li key={p}>{p}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="m-0 mt-2 text-[10px] text-slate-400">অ্যাডমিন অ্যাকাউন্ট: {admins.join(', ') || '—'}</p>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="m-0 text-sm font-black text-slate-900">প্রয়োজনীয় env রিপোর্ট</h2>
              <p className="m-0 mt-1 text-[11px] text-slate-500">নাম ও উদ্দেশ্য ছাড়া কোনো মান কখনো দেখানো হয় না।</p>
              <ul className="m-0 mt-2 list-none space-y-1.5 p-0 text-[11px]">
                {envReport.map((e) => (
                  <li key={e.name} className="rounded-lg bg-slate-50 px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-slate-700">{e.name}</span>
                      <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-black ${
                        e.effective ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {e.effective ? 'চালু' : 'দরকার'}
                      </span>
                    </div>
                    <p className="m-0 mt-0.5 text-[10px] text-slate-500">{e.purpose}</p>
                    {e.fallback && <p className="m-0 text-[10px] text-slate-400">{e.fallback}</p>}
                  </li>
                ))}
              </ul>
              {mail && !mail.resend && !mail.smtp && (
                <p className="m-0 mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-900">
                  ইমেইল প্রোভাইডার নেই — RESEND_API_KEY ও MAIL_FROM দরকার।
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="m-0 text-sm font-black text-slate-900">সব ইন্টিগ্রেশন</h2>
              <ul className="m-0 mt-2 grid list-none grid-cols-2 gap-1.5 p-0 text-[11px]">
                {integrations.map((i) => (
                  <li key={i.name} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5">
                    <span className="truncate font-mono text-slate-600">{i.name}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${i.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-500'}`}>
                      {i.configured ? 'সেট' : 'নেই'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
