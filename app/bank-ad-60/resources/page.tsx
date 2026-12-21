'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  FolderArchive,
  Plus,
  Search,
  ExternalLink,
  BookOpen,
  FileText,
  Globe,
  Newspaper,
  Trash2,
  X,
  RotateCcw,
  AlertTriangle,
  RefreshCw,
  Video,
} from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';

interface ResourceItem {
  _id: string;
  resourceId: string;
  subject: string;
  title: string;
  type: string;
  url: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Active' | 'Completed' | 'Bookmarked';
  notes: string;
  isSystem: boolean;
}

const TYPE_TABS = [
  { value: 'All', label: 'সব ফরম্যাট' },
  { value: 'Website', label: 'Website' },
  { value: 'PDF', label: 'PDF' },
  { value: 'Book', label: 'Book' },
  { value: 'Newspaper', label: 'Newspaper' },
  { value: 'Video', label: 'Video' },
];

export default function BankAdResourcesPage() {
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Add Custom Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formSubject, setFormSubject] = useState('Banking & GK');
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState('Website');
  const [formUrl, setFormUrl] = useState('');
  const [formPriority, setFormPriority] = useState('High');
  const [formNotes, setFormNotes] = useState('');

  const fetchResources = async () => {
    setLoadError(null);
    try {
      const res = await fetch('/api/bank-ad/resources', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data?.error || 'রিসোর্স ভল্ট লোড করতে সমস্যা হয়েছে');
        return;
      }
      setResources(data.resources || []);
    } catch {
      setLoadError('সার্ভারের সাথে সংযোগ করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, []);

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle || !formSubject) {
      toast.error('শিরোনাম ও বিষয় পূরণ করুন');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/bank-ad/resources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: formSubject,
          title: formTitle,
          type: formType,
          url: formUrl,
          priority: formPriority,
          notes: formNotes,
        }),
      });

      if (res.ok) {
        toast.success('কাস্টম রিসোর্স সফলভাবে যোগ হয়েছে!');
        setModalOpen(false);
        setFormTitle('');
        setFormUrl('');
        setFormNotes('');
        fetchResources();
      } else {
        const err = await res.json();
        toast.error(err.error || 'সংরক্ষণ ব্যর্থ হয়েছে');
      }
    } catch {
      toast.error('সংরক্ষণ ব্যর্থ হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const nextStatus =
      currentStatus === 'Active'
        ? 'Completed'
        : currentStatus === 'Completed'
        ? 'Bookmarked'
        : 'Active';
    const prevResources = resources;
    try {
      setResources((prev) =>
        prev.map((r) =>
          r._id === id ? { ...r, status: nextStatus as ResourceItem['status'] } : r
        )
      );
      const res = await fetch('/api/bank-ad/resources', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      if (!res.ok) {
        setResources(prevResources);
        toast.error('আপডেট ব্যর্থ হয়েছে');
        return;
      }
      toast.success(`স্ট্যাটাস: ${nextStatus}`);
    } catch {
      setResources(prevResources);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('আপনি কি এই কাস্টম রিসোর্স মুছে ফেলতে চান?')) return;
    const prevResources = resources;
    try {
      setResources((prev) => prev.filter((r) => r._id !== id));
      const res = await fetch(`/api/bank-ad/resources?id=${id}`, { method: 'DELETE' });
      if (!res.ok) {
        setResources(prevResources);
        toast.error('মুছে ফেলতে ব্যর্থ হয়েছে');
        return;
      }
      toast.success('মুছে ফেলা হয়েছে');
    } catch {
      setResources(prevResources);
    }
  };

  const resetFilters = () => {
    setSelectedSubject('All');
    setSelectedType('All');
    setSearchQuery('');
  };

  const hasActiveFilters =
    selectedSubject !== 'All' || selectedType !== 'All' || searchQuery.trim() !== '';

  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      if (selectedSubject !== 'All' && r.subject !== selectedSubject) return false;
      if (selectedType !== 'All' && r.type !== selectedType) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inTitle = r.title.toLowerCase().includes(q);
        const inNotes = (r.notes || '').toLowerCase().includes(q);
        if (!inTitle && !inNotes) return false;
      }
      return true;
    });
  }, [resources, selectedSubject, selectedType, searchQuery]);

  const stats = useMemo(() => {
    const total = resources.length;
    const bookmarked = resources.filter((r) => r.status === 'Bookmarked').length;
    const completed = resources.filter((r) => r.status === 'Completed').length;
    return { total, bookmarked, completed };
  }, [resources]);

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'PDF':
        return <FileText className="w-4 h-4 text-danger" />;
      case 'Book':
        return <BookOpen className="w-4 h-4 text-amber-600" />;
      case 'Newspaper':
        return <Newspaper className="w-4 h-4 text-sky-600" />;
      case 'Video':
        return <Video className="w-4 h-4 text-purple-600" />;
      default:
        return <Globe className="w-4 h-4 text-primary" />;
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 rounded-3xl bg-cream border border-line" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-white border border-line" />
          ))}
        </div>
      </div>
    );
  }

  if (loadError && resources.length === 0) {
    return (
      <div className="bg-white border border-line rounded-3xl p-8 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-warning-text mx-auto" />
        <div className="space-y-1">
          <h3 className="text-base font-bold text-ink">রিসোর্স ভল্ট লোড করা যায়নি</h3>
          <p className="text-xs text-muted">{loadError}</p>
        </div>
        <button
          onClick={() => {
            setLoading(true);
            fetchResources();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>আবার চেষ্টা করুন</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header + Stats */}
      <div className="bg-cream border border-line rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-line text-primary text-xs font-bold">
                <FolderArchive className="w-3.5 h-3.5" />
                <span>অফিসিয়াল ও স্ট্যান্ডার্ড</span>
              </span>
              <span className="text-xs font-semibold text-muted">
                মোট: <strong className="text-ink">{toBnDigits(stats.total)}</strong> • বুকমার্ক:{' '}
                <strong className="text-ink">{toBnDigits(stats.bookmarked)}</strong> • সম্পন্ন:{' '}
                <strong className="text-ink">{toBnDigits(stats.completed)}</strong>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-ink tracking-tight">
              পরীক্ষার রিসোর্স ও বুক ভল্ট
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              বাংলাদেশ ব্যাংক প্রস্তুতিমূলক অফিসিয়াল লিংক, সেরা বইয়ের রেফারেন্স এবং আপনার নিজস্ব নোট বা ভিডিও সংরক্ষণ করুন।
            </p>
          </div>

          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-xs transition shadow-sm self-start lg:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>কাস্টম রিসোর্স যোগ করুন</span>
          </button>
        </div>
      </div>

      {/* Format Tabs + Filter Bar */}
      <div className="bg-white border border-line rounded-2xl p-4 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
          <div className="flex flex-wrap items-center gap-1.5">
            {TYPE_TABS.map((tab) => {
              const active = selectedType === tab.value;
              return (
                <button
                  key={tab.value}
                  onClick={() => setSelectedType(tab.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-cream/50 text-ink border-line hover:bg-cream'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary-dark font-semibold"
            >
              <RotateCcw className="w-3 h-3" />
              <span>ফিল্টার রিসেট</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted" />
            <input
              type="text"
              placeholder="রিসোর্স, বই বা নোট খুঁজুন…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-cream/40 border border-line rounded-xl pl-9 pr-3 py-2 text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>

          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="bg-cream/40 border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary font-medium"
          >
            <option value="All">সকল বিষয় (All Subjects)</option>
            <option value="Banking & GK">Banking & GK</option>
            <option value="Math">Math</option>
            <option value="Analytical">Analytical</option>
            <option value="English">English</option>
            <option value="Bangla">Bangla</option>
            <option value="ICT">ICT</option>
            <option value="Written">Written</option>
            <option value="All Subjects">All Subjects</option>
          </select>
        </div>
      </div>

      {/* Resource Cards Grid */}
      {filteredResources.length === 0 ? (
        <div className="bg-white border border-line rounded-3xl p-10 text-center space-y-3 shadow-sm">
          <FolderArchive className="w-10 h-10 text-primary/60 mx-auto" />
          <h4 className="text-base font-bold text-ink">কোনো রিসোর্স পাওয়া যায়নি</h4>
          <p className="text-xs text-muted">
            ফিল্টার পরিবর্তন করুন অথবা নতুন কাস্টম রিসোর্স যোগ করুন।
          </p>
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>সব রিসোর্স দেখুন</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredResources.map((item) => {
            const isUrl =
              item.url && (item.url.startsWith('http') || item.url.startsWith('/'));
            return (
              <div
                key={item._id}
                className="bg-white border border-line hover:border-primary/40 rounded-2xl p-5 transition-all duration-200 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="p-2.5 rounded-xl bg-cream border border-line">
                        {getTypeIcon(item.type)}
                      </span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono text-muted">
                            {item.resourceId}
                          </span>
                          <span className="text-[10px] text-muted">• {item.type}</span>
                        </div>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-primary-tint text-primary border border-teal-200 inline-block mt-0.5">
                          {item.subject}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        item.priority === 'High'
                          ? 'bg-rose-50 text-danger border-rose-200'
                          : item.priority === 'Medium'
                          ? 'bg-sky-50 text-sky-700 border-sky-200'
                          : 'bg-slate-100 text-muted border-line'
                      }`}
                    >
                      {item.priority} Priority
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-ink leading-snug">
                    {item.title}
                  </h3>

                  {item.notes && (
                    <p className="text-xs text-muted leading-relaxed bg-cream/60 p-3 rounded-xl border border-line">
                      {item.notes}
                    </p>
                  )}
                </div>

                {/* Bottom Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-line text-xs">
                  {isUrl ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary-tint hover:bg-primary text-primary hover:text-white border border-teal-200 font-semibold transition"
                    >
                      <span>রিসোর্স খুলুন</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <span className="text-muted italic text-[11px] truncate max-w-[200px]">
                      {item.url || 'Standard Edition'}
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleStatus(item._id, item.status)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition ${
                        item.status === 'Completed'
                          ? 'bg-emerald-50 text-success border-emerald-200'
                          : item.status === 'Bookmarked'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-cream border-line text-ink hover:border-primary/40'
                      }`}
                      title="স্ট্যাটাস পরিবর্তন"
                    >
                      {item.status}
                    </button>

                    {!item.isSystem && (
                      <button
                        onClick={() => handleDelete(item._id)}
                        className="p-1.5 rounded-lg text-muted hover:text-danger hover:bg-rose-50 transition"
                        title="মুছুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Custom Resource Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="bg-white border border-line rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl relative text-ink my-8">
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 text-muted hover:text-ink p-1 rounded-lg hover:bg-cream transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 mb-6">
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary-tint text-primary border border-teal-200 font-semibold">
                কাস্টম রিসোর্স
              </span>
              <h3 className="text-xl font-bold text-ink">নতুন রিসোর্স যোগ করুন</h3>
              <p className="text-xs text-muted">
                আপনার পছন্দের ড্রাইভ লিংক, ইউটিউব প্লেলিস্ট বা বইয়ের তথ্য সংরক্ষণ করুন।
              </p>
            </div>

            <form onSubmit={handleAddResource} className="space-y-4 text-xs">
              <div>
                <label className="block text-muted font-medium mb-1">রিসোর্স শিরোনাম *</label>
                <input
                  type="text"
                  required
                  placeholder="যেমন: BB AD 2024 Math Solution PDF"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-muted font-medium mb-1">বিষয় *</label>
                  <select
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  >
                    <option value="Banking & GK">Banking & GK</option>
                    <option value="Math">Math</option>
                    <option value="Analytical">Analytical</option>
                    <option value="English">English</option>
                    <option value="Bangla">Bangla</option>
                    <option value="ICT">ICT</option>
                    <option value="Written">Written</option>
                    <option value="All Subjects">All Subjects</option>
                  </select>
                </div>

                <div>
                  <label className="block text-muted font-medium mb-1">টাইপ</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  >
                    <option value="Website">Website</option>
                    <option value="PDF">PDF</option>
                    <option value="Book">Book</option>
                    <option value="Newspaper">Newspaper</option>
                    <option value="Video">Video</option>
                  </select>
                </div>

                <div>
                  <label className="block text-muted font-medium mb-1">প্রায়োরিটি</label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value)}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-muted font-medium mb-1">URL বা ফাইল পাথ / বইয়ের এডিশন</label>
                <input
                  type="text"
                  placeholder="https://... অথবা প্রিন্ট এডিশন"
                  value={formUrl}
                  onChange={(e) => setFormUrl(e.target.value)}
                  className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary font-mono"
                />
              </div>

              <div>
                <label className="block text-muted font-medium mb-1">নোট / পড়ার সেরা চ্যাপ্টার</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="কোন কোন পৃষ্ঠা বা চ্যাপ্টারে জোর দিতে হবে…"
                  className="w-full bg-white border border-line rounded-xl p-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-muted hover:text-ink"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold transition shadow-sm disabled:opacity-50"
                >
                  {saving ? 'সংরক্ষণ হচ্ছে…' : 'রিসোর্স সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
