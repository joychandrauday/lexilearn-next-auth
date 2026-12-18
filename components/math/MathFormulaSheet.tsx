'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import {
  ThunderboltOutlined,
  CopyOutlined,
  CheckOutlined,
  BookOutlined,
  SearchOutlined,
  AppstoreOutlined,
  BarsOutlined,
  ArrowRightOutlined,
} from '@ant-design/icons';
import { toast } from 'sonner';
import MathKatexRenderer from './MathKatexRenderer';
import { toBanglaDigits } from '../../lib/math/syllabus-config';

interface MathFormulaSheetProps {
  stream: 'bank' | 'bcs' | 'primary_ntrca';
  selectedTopic?: string;
  onSelectTopicForDrill?: (topic: string) => void;
  onRequestGuestSave?: (payload: { title: string; content: string }) => void;
}

export default function MathFormulaSheet({
  stream,
  selectedTopic,
  onSelectTopicForDrill,
  onRequestGuestSave,
}: MathFormulaSheetProps) {
  const { data: session } = useSession();
  const userEmail = session?.user?.email || '';

  const [loading, setLoading] = useState(true);
  const [vaults, setVaults] = useState<any[]>([]);
  const [activeTopicFilter, setActiveTopicFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'cards' | 'compact'>('cards');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    if (selectedTopic && selectedTopic !== 'all') {
      setActiveTopicFilter(selectedTopic);
    } else {
      setActiveTopicFilter('all');
    }
  }, [selectedTopic, stream]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setVaults([]);

    fetch(`/api/math/formulas?${new URLSearchParams({ stream }).toString()}`, {
      signal: controller.signal,
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setVaults(data.vaults || []);
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          toast.error('গণিত সূত্র লোড করতে সমস্যা হয়েছে');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [stream]);

  const availableTopics = useMemo(() => {
    const map = new Map<string, string>();
    vaults.forEach((v) => {
      if (v.topic) {
        map.set(v.topic, v.titleBn || v.title || v.topic.replace(/_/g, ' '));
      }
    });
    return Array.from(map.entries()).map(([topic, label]) => ({ topic, label }));
  }, [vaults]);

  const filteredVaults = useMemo(() => {
    let result = vaults;

    if (activeTopicFilter !== 'all') {
      result = result.filter((v) => v.topic === activeTopicFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result
        .map((v) => {
          const matchedFormulas = v.formulas?.filter((f: any) => {
            return (
              f.name?.toLowerCase().includes(q) ||
              f.latex?.toLowerCase().includes(q) ||
              f.explanation?.toLowerCase().includes(q) ||
              f.shortcutHack?.toLowerCase().includes(q)
            );
          });

          const titleMatched =
            v.title?.toLowerCase().includes(q) ||
            v.titleBn?.toLowerCase().includes(q) ||
            v.category?.toLowerCase().includes(q) ||
            v.topic?.toLowerCase().includes(q);

          if (titleMatched) return v;
          if (matchedFormulas && matchedFormulas.length > 0) {
            return { ...v, formulas: matchedFormulas };
          }
          return null;
        })
        .filter(Boolean);
    }

    return result;
  }, [vaults, activeTopicFilter, searchQuery]);

  const totalFormulaCount = useMemo(() => {
    return filteredVaults.reduce((acc, v) => acc + (v.formulas?.length || 0), 0);
  }, [filteredVaults]);

  const handleCopyFormula = (formula: any, key: string) => {
    const text = `${formula.name}\nFormula: ${formula.latex}\nExplanation: ${formula.explanation}\nShortcut: ${formula.shortcutHack || 'N/A'}`;
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success('সূত্রটি কপি করা হয়েছে');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSaveToNotebook = async (vault: any, formula: any, key: string) => {
    const title = `[Formula - ${vault.stream.toUpperCase()}] ${formula.name}`;
    const content = `সূত্র:\n$$${formula.latex}$$\n\nব্যবহার:\n${formula.explanation}\n\nউদাহরণ:\n${formula.sampleApplication || ''}`;

    if (!userEmail) {
      if (onRequestGuestSave) {
        onRequestGuestSave({ title, content });
      }
      return;
    }

    setSavingKey(key);
    try {
      const res = await fetch('/api/user/notebook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userEmail,
          title,
          itemType: 'rule',
          subject: 'math',
          category: vault.category,
          content,
          mnemonic: formula.shortcutHack ? `শর্টকাট: ${formula.shortcutHack}` : '',
          tags: [vault.stream, vault.topic, 'formula-vault'],
          targetExam: vault.stream.toUpperCase(),
          priority: 'high',
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success(`"${formula.name}" নোটবুকে সেভ হয়েছে`);
      } else {
        toast.error(data.error || 'সংরক্ষণ ব্যর্থ হয়েছে');
      }
    } catch {
      toast.error('নেটওয়ার্ক সংযোগে সমস্যা হয়েছে');
    } finally {
      setSavingKey(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-white border border-[#C5A880]/60 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-52 rounded-2xl bg-white border border-[#C5A880]/60 animate-pulse" />
          <div className="h-52 rounded-2xl bg-white border border-[#C5A880]/60 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="bg-white border border-[#C5A880]/70 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <SearchOutlined className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="সূত্র বা অধ্যায় খুঁজুন (যেমন: discount, interest, লসাগু)..."
              aria-label="সূত্র অনুসন্ধান"
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-[#FFF9EE] border border-[#C5A880] text-sm text-[#1A2E2A] placeholder:text-stone-500 focus:outline-none focus:border-[#0B5A54]"
            />
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            <span className="text-xs font-semibold text-stone-700">
              মোট সূত্র: <strong className="text-[#0B5A54]">{toBanglaDigits(totalFormulaCount)}টি</strong>
            </span>

            <div className="inline-flex bg-[#FFF9EE] p-1 rounded-xl border border-[#C5A880]/70">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-[#0B5A54] text-[#FFF9EE]'
                    : 'text-[#1A2E2A] hover:bg-white'
                }`}
              >
                <AppstoreOutlined />
                <span>কার্ড</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('compact')}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'compact'
                    ? 'bg-[#0B5A54] text-[#FFF9EE]'
                    : 'text-[#1A2E2A] hover:bg-white'
                }`}
              >
                <BarsOutlined />
                <span>তালিকা</span>
              </button>
            </div>
          </div>
        </div>

        {/* Chapter Filter Chips */}
        {availableTopics.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTopicFilter('all')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTopicFilter === 'all'
                  ? 'bg-[#0B5A54] text-[#FFF9EE]'
                  : 'bg-[#FFF9EE] text-[#1A2E2A] border border-[#C5A880]/70 hover:border-[#0B5A54]'
              }`}
            >
              সকল অধ্যায়
            </button>
            {availableTopics.map((t) => (
              <button
                key={t.topic}
                type="button"
                onClick={() => setActiveTopicFilter(t.topic)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeTopicFilter === t.topic
                    ? 'bg-[#0B5A54] text-[#FFF9EE]'
                    : 'bg-[#FFF9EE] text-[#1A2E2A] border border-[#C5A880]/70 hover:border-[#0B5A54]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Empty State */}
      {filteredVaults.length === 0 ? (
        <div className="text-center py-12 px-4 bg-white border border-[#C5A880]/70 rounded-2xl">
          <h3 className="text-[#1A2E2A] font-bold text-base mb-1">কোন সূত্র পাওয়া যায়নি</h3>
          <p className="text-stone-600 text-xs mb-4">সার্চ বা অধ্যায় ফিল্টার পরিবর্তন করুন।</p>
          <button
            type="button"
            onClick={() => {
              setActiveTopicFilter('all');
              setSearchQuery('');
            }}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-sm font-bold cursor-pointer"
          >
            সব সূত্র দেখুন
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredVaults.map((vault) => (
            <section
              key={vault._id || vault.topic}
              className="bg-white border border-[#C5A880]/70 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200">
                <div>
                  <h3 className="text-lg font-extrabold text-[#1A2E2A] m-0">
                    {vault.titleBn || vault.title}
                  </h3>
                  {vault.titleBn && vault.title && (
                    <p className="text-xs text-stone-600 m-0 mt-0.5">{vault.title}</p>
                  )}
                </div>

                {onSelectTopicForDrill && (
                  <button
                    type="button"
                    onClick={() => onSelectTopicForDrill(vault.topic)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#0F766E] transition-colors cursor-pointer"
                  >
                    <span>এই টপিকে ড্রিল করুন</span>
                    <ArrowRightOutlined />
                  </button>
                )}
              </div>

              {viewMode === 'cards' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(vault.formulas || []).map((formula: any, fIdx: number) => {
                    const key = `${vault.topic}_${fIdx}`;
                    return (
                      <div
                        key={key}
                        className="bg-[#FFF9EE] border border-[#C5A880]/80 rounded-xl p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-2">
                            <h4 className="text-sm font-bold text-[#1A2E2A] m-0">{formula.name}</h4>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleCopyFormula(formula, key)}
                                aria-label="সূত্র কপি করুন"
                                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-stone-600 hover:text-[#0B5A54] hover:bg-white cursor-pointer"
                              >
                                {copiedKey === key ? (
                                  <CheckOutlined className="text-[#0B5A54]" />
                                ) : (
                                  <CopyOutlined />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={savingKey === key}
                                onClick={() => handleSaveToNotebook(vault, formula, key)}
                                aria-label="নোটবুকে সেভ করুন"
                                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[#0B5A54] hover:bg-white cursor-pointer"
                              >
                                <BookOutlined />
                              </button>
                            </div>
                          </div>

                          <div className="my-2">
                            <MathKatexRenderer content={`$$${formula.latex}$$`} variant="light" />
                          </div>

                          <p className="text-xs text-[#1A2E2A] leading-relaxed mb-2">
                            {formula.explanation}
                          </p>

                          {formula.shortcutHack && (
                            <div className="text-xs bg-white border border-[#C5A880]/60 rounded-lg p-2.5 text-[#1A2E2A]">
                              <span className="font-bold text-[#0B5A54] inline-flex items-center gap-1 mr-1">
                                <ThunderboltOutlined /> শর্টকাট:
                              </span>
                              {formula.shortcutHack}
                            </div>
                          )}
                        </div>

                        {formula.sampleApplication && (
                          <div className="text-[11px] text-stone-700 pt-2 border-t border-[#C5A880]/50">
                            <strong>উদাহরণ:</strong> {formula.sampleApplication}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="divide-y divide-stone-200">
                  {(vault.formulas || []).map((f: any, fIdx: number) => (
                    <div
                      key={`${vault.topic}_compact_${fIdx}`}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <span className="text-sm font-bold text-[#1A2E2A]">{f.name}</span>
                      <div className="text-sm">
                        <MathKatexRenderer content={`$$${f.latex}$$`} variant="light" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
