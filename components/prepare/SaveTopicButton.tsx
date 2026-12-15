'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';

/** Save a topic into the user's notebook (login required, gentle prompt). */
export default function SaveTopicButton({
  categorySlug,
  subjectKey,
  topicKey,
}: {
  categorySlug: string;
  subjectKey: string;
  topicKey: string;
}) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/prepare/save-topic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ categorySlug, subjectKey, topicKey }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        toast.error(json?.error || 'নোটবুকে রাখা যায়নি');
        return;
      }
      setSaved(true);
      toast.success(json.message || 'নোটবুকে রাখা হয়েছে!');
    } catch {
      toast.error('নোটবুকে রাখা যায়নি');
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      type="button"
      onClick={save}
      disabled={saving || saved}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:border-[#0F766E] text-slate-800 text-sm font-bold px-4 py-2.5 disabled:opacity-60"
    >
      {saved ? 'নোটবুকে রাখা হয়েছে' : saving ? 'রাখা হচ্ছে…' : 'নোটবুকে রাখো'}
    </button>
  );
}
