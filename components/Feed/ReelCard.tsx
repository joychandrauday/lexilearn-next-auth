'use client';

import React, { useState } from 'react';
import {
  HeartFilled,
  HeartOutlined,
  BookFilled,
  BookOutlined,
  SoundOutlined,
  ShareAltOutlined,
  CheckCircleFilled,
  CloseCircleFilled,
  ThunderboltFilled,
  BulbOutlined,
  RobotOutlined,
  TrophyOutlined,
  UserOutlined,
  FireOutlined,
  CheckOutlined,
  PlusOutlined,
  LinkOutlined,
  CopyOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { Button, Tag, Modal } from 'antd';
import { toast } from 'sonner';
import { registerToastOptions } from '../../lib/lead-toast';
import axios from 'axios';
import { useSession } from 'next-auth/react';
import { siteConfig, getStoredUserEmail, triggerAuthRequest } from '../../lib/config/site';

export interface IReelPost {
  _id: string;
  title: string;
  content: string;
  type: 'micro_lesson' | 'vocab_card' | 'exam_mcq' | 'user_progress' | 'daily_editorial';
  tags: string[];
  category: 'bcs' | 'bank' | 'primary' | 'ntrca' | 'general';
  difficulty?: 'easy' | 'medium' | 'hard';
  author: {
    name: string;
    email: string;
    avatar?: string;
    role: 'admin' | 'user' | 'lexibot';
  };
  mcqData?: {
    question: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    userVotes?: Record<string, number>;
  };
  vocabData?: {
    word: string;
    meaning: string;
    bangla: string;
    mnemonic?: string;
    partOfSpeech?: string;
    exampleSentence?: string;
    examTags?: string[];
  };
  progressData?: {
    wordsLearned?: number;
    quizScore?: number;
    accuracy?: number;
    streakDays?: number;
    badgeTitle?: string;
  };
  likes: number;
  likedBy: string[];
  bookmarks: number;
  bookmarkedBy: string[];
  viewsCount: number;
  isLiked?: boolean;
  isBookmarked?: boolean;
  isPinned?: boolean;
  status?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  createdAt: string;
}

interface ReelCardProps {
  post: IReelPost;
  userEmail: string;
  onTagClick?: (tag: string) => void;
  onAskAI?: (prompt: string) => void;
}

export default function ReelCard({ post, userEmail, onTagClick, onAskAI }: ReelCardProps) {
  const { data: session } = useSession();
  const [likes, setLikes] = useState(post.likes || 0);
  const [isLiked, setIsLiked] = useState(!!post.isLiked);
  const [bookmarks, setBookmarks] = useState(post.bookmarks || 0);
  const [isBookmarked, setIsBookmarked] = useState(!!post.isBookmarked);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [savedToNotebook, setSavedToNotebook] = useState(false);
  const [savingNotebook, setSavingNotebook] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [revealLessonAnswer, setRevealLessonAnswer] = useState(false);

  // Save to Notebook handler
  const handleSaveToNotebook = async () => {
    const savedEmail = getStoredUserEmail();
    const isAuthed = !!(session?.user?.email || savedEmail);

    if (!isAuthed) {
      triggerAuthRequest();
      toast.error('নোটবুকে সংরক্ষণ করতে লগইন বা রেজিস্ট্রেশন করো', registerToastOptions());
      return;
    }

    const effectiveEmail = session?.user?.email || savedEmail || userEmail;
    setSavingNotebook(true);

    try {
      const res = await axios.post('/api/user/notebook', {
        userEmail: effectiveEmail,
        title: post.vocabData?.word || post.title,
        itemType:
          post.type === 'vocab_card'
            ? 'word'
            : post.type === 'micro_lesson'
            ? 'rule'
            : post.type === 'exam_mcq'
            ? 'question'
            : 'topic',
        subject: post.category === 'bcs' || post.category === 'bank' ? 'english' : 'general',
        content: post.vocabData?.meaning || post.mcqData?.explanation || post.content || '',
        secondaryText: post.vocabData?.bangla || '',
        mnemonic: post.vocabData?.mnemonic || '',
        tags: post.tags || [post.category],
        targetExam: post.category?.toUpperCase() || 'BCS',
        priority: 'high',
      });

      if (res.data.success) {
        setSavedToNotebook(true);
        toast.success('প্রস্তুতি নোটবুকে যুক্ত হয়েছে!');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(siteConfig.events.notebookUpdated));
          window.dispatchEvent(new CustomEvent(siteConfig.events.legacyNotebookUpdated));
        }
      }
    } catch {
      toast.error('নোটবুকে যুক্ত করতে সমস্যা হয়েছে');
    } finally {
      setSavingNotebook(false);
    }
  };

  // Like handler
  const handleLike = async () => {
    if (!session?.user?.email) {
      triggerAuthRequest();
      toast.info('লাইক করতে লগইন করুন');
      return;
    }
    const nextState = !isLiked;
    setIsLiked(nextState);
    setLikes((prev) => (nextState ? prev + 1 : Math.max(0, prev - 1)));

    try {
      await axios.post(`/api/feed/${post._id}/react`, {
        action: 'like',
      });
    } catch {
      setIsLiked(!nextState);
      setLikes((prev) => (!nextState ? prev + 1 : Math.max(0, prev - 1)));
    }
  };

  // Text to speech
  const handlePronounce = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  // MCQ selection
  const handleSelectOption = async (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    setShowExplanation(true);

    // Guests can reveal the answer locally; votes are persisted only for
    // logged-in users (one vote per user).
    if (!session?.user?.email) return;

    try {
      await axios.post(`/api/feed/${post._id}/react`, {
        action: 'vote',
        optionIndex: idx,
      });
    } catch {
      // silent
    }
  };

  // Share Helpers
  const getShareUrl = () => {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}/feed#${post._id}`;
    }
    return `https://${siteConfig.links.domain}/feed#${post._id}`;
  };

  const getShareText = () => {
    if (post.vocabData) {
      return `[${siteConfig.name} প্রস্তুতি ক্যাপসুল]\n${post.vocabData.word} (${post.vocabData.bangla})\nঅর্থ: ${post.vocabData.meaning}\nনেমোনিক: ${post.vocabData.mnemonic || 'বিসিএস ও ব্যাংক প্রস্তুতি'}\n\n${siteConfig.name}-এ আরও দেখুন: ${getShareUrl()}`;
    }
    if (post.mcqData) {
      return `[বিসিএস/ব্যাংক কুইজ চ্যালেঞ্জ]\nপ্রশ্ন: ${post.mcqData.question}\nসঠিক উত্তর ও ব্যাখ্যা দেখুন ${siteConfig.name}-এ: ${getShareUrl()}`;
    }
    return `[${siteConfig.name} প্রস্তুতি ক্যাপসুল]\n${post.title}\n${post.content.slice(0, 140)}...\n\nবিস্তারিত পড়ুন: ${getShareUrl()}`;
  };

  const handleCopyLink = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(getShareUrl());
      toast.success('ক্যাপসুল লিংক কপি করা হয়েছে!');
    }
  };

  const handleCopySummary = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(getShareText());
      toast.success('স্টাডি ক্যাপসুল সম্পূর্ণ টেক্সট কপি হয়েছে!');
    }
  };

  const handleSocialShare = (platform: 'facebook' | 'whatsapp' | 'linkedin') => {
    const url = getShareUrl();
    const text = getShareText();
    let shareLink = '';

    if (platform === 'facebook') {
      shareLink = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    } else if (platform === 'whatsapp') {
      shareLink = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    } else if (platform === 'linkedin') {
      shareLink = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
    }

    if (shareLink && typeof window !== 'undefined') {
      window.open(shareLink, '_blank', 'width=600,height=500');
    }
  };

  const handleOpenShare = () => {
    setIsShareModalOpen(true);
  };

  // Calculate MCQ percentages
  const votes = post.mcqData?.userVotes || {};
  const totalVotes = Object.values(votes).reduce((a, b) => a + (Number(b) || 0), 0);

  const getVotePercent = (idx: number) => {
    if (totalVotes === 0) return 0;
    const count = Number((votes as any)[String(idx)]) || 0;
    return Math.round((count / totalVotes) * 100);
  };

  const hasVocab = !!(
    post.vocabData &&
    (post.vocabData.word?.trim() ||
      post.vocabData.bangla?.trim() ||
      post.vocabData.meaning?.trim() ||
      post.vocabData.mnemonic?.trim() ||
      post.vocabData.exampleSentence?.trim() ||
      (post.vocabData.examTags && post.vocabData.examTags.length > 0))
  );
  const hasMcq = !!(
    post.mcqData &&
    post.mcqData.question?.trim() &&
    Array.isArray(post.mcqData.options) &&
    post.mcqData.options.length > 0
  );

  return (
    <div
      id={post._id}
      className="w-full max-w-xl max-h-full sm:max-h-[640px] bg-white rounded-3xl border border-gray-200/90 shadow-xl flex flex-col overflow-hidden relative transition-all"
    >
      {/* Top Header Badge */}
      <div className="px-5 pt-4 pb-2 flex items-center justify-between border-b border-line bg-cream/60 shrink-0">
        {(() => {
          const isOfficial =
            post.author.role === 'lexibot' ||
            post.author.role === 'admin' ||
            /owl ai|editorial bot|editorial scraper/i.test(post.author.name || '');
          const displayName = isOfficial ? 'OwlPrep মেন্টর' : post.author.name || 'শিক্ষার্থী';
          return (
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
                  isOfficial
                    ? 'bg-primary-tint border-teal-200 text-primary'
                    : 'bg-cream border-line text-ink'
                }`}
              >
                {isOfficial ? (
                  <img src="/iconflat.png" alt="" className="w-5 h-5 object-contain" />
                ) : (
                  <UserOutlined className="text-xs" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-xs text-ink">{displayName}</span>
                  {isOfficial && (
                    <span className="bg-primary-tint text-primary border border-teal-200 text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                      OwlPrep
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-muted font-medium block">
                  {post.category?.toUpperCase()} প্রস্তুতি
                  {post.createdAt
                    ? ` · ${new Date(post.createdAt).toLocaleDateString('bn-BD', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        timeZone: 'Asia/Dhaka',
                      })}`
                    : ''}
                </span>
              </div>
            </div>
          );
        })()}

        <div className="flex items-center gap-1.5">
          {post.status === 'pending' && (
            <Tag color="orange" className="font-bold text-[10px] rounded-md m-0 border-0 flex items-center gap-1">
              <ClockCircleOutlined /> পর্যালোচনায় অপেক্ষমাণ
            </Tag>
          )}
          {post.status === 'rejected' && (
            <Tag color="error" className="font-bold text-[10px] rounded-md m-0 border-0">
              বাতিল
            </Tag>
          )}
          {post.isPinned && (
            <Tag color="gold" className="text-[10px] font-black rounded-md m-0 border-0">
              পিন্ড
            </Tag>
          )}
          <Tag color="cyan" className="font-bold text-[10px] rounded-md m-0 border-0">
            {post.type === 'vocab_card'
              ? 'ভোকাবুলারি'
              : post.type === 'exam_mcq'
              ? 'MCQ কুইজ'
              : post.type === 'micro_lesson'
              ? 'ছোট লেসন'
              : post.type === 'user_progress'
              ? 'মাইলস্টোন'
              : 'সম্পাদকীয়'}
          </Tag>
        </div>
      </div>

      {/* Main Content Area (Scrollable if needed, nicely padded) */}
      <div className="min-h-0 flex-1 px-5 py-4 overflow-y-auto no-scrollbar space-y-3">
        <h3 className="font-black text-base sm:text-lg text-gray-900 m-0 leading-snug">
          {post.title}
        </h3>
        {post.type === 'exam_mcq' &&
          (!hasMcq || selectedOption !== null || showExplanation) &&
          post.content?.trim() &&
          post.content.trim() !== post.title?.trim() &&
          post.content.trim() !== post.mcqData?.question?.trim() && (
            <p className="text-xs text-gray-600 leading-relaxed m-0">{post.content.trim()}</p>
          )}

        {/* 1. VOCABULARY CARD */}
        {hasVocab && (
          <div className="bg-gradient-to-br from-slate-50 via-emerald-50/30 to-teal-50/20 p-4 rounded-2xl border border-emerald-100/70 space-y-2.5">
            {post.vocabData.word?.trim() && (
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight block">
                    {post.vocabData.word}
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                    {post.vocabData.partOfSpeech || 'Word'}
                  </span>
                </div>
                <Button
                  shape="circle"
                  icon={<SoundOutlined />}
                  loading={speaking}
                  onClick={() => handlePronounce(post.vocabData?.word || '')}
                  className="bg-emerald-600 hover:!bg-emerald-500 !text-white border-0 shadow-xs"
                />
              </div>
            )}

            {post.vocabData.bangla?.trim() && (
              <div className="flex items-baseline gap-2 pt-1 border-t border-emerald-100/60">
                <span className="font-bold text-gray-600 text-xs shrink-0">বাংলা অর্থ:</span>
                <span className="font-black text-emerald-900 text-base sm:text-lg">
                  {post.vocabData.bangla}
                </span>
              </div>
            )}

            {post.vocabData.meaning && (
              <div className="text-xs text-gray-700 leading-relaxed font-medium">
                <span className="font-bold text-gray-500 text-[11px] block">ইংরেজি অর্থ:</span>
                {post.vocabData.meaning}
              </div>
            )}

            {post.vocabData.mnemonic && (
              <div className="bg-amber-50/90 border border-amber-200/80 p-2.5 rounded-xl flex items-start gap-2 text-xs">
                <BulbOutlined className="text-amber-600 text-sm mt-0.5 shrink-0" />
                <div>
                  <span className="font-bold text-amber-950 text-[11px] block">মনে রাখার কৌশল:</span>
                  <span className="text-amber-900 leading-snug">{post.vocabData.mnemonic}</span>
                </div>
              </div>
            )}

            {post.vocabData.exampleSentence && (
              <div className="bg-white/90 p-2.5 rounded-xl border border-gray-100 text-xs text-gray-600 italic">
                &ldquo;{post.vocabData.exampleSentence}&rdquo;
              </div>
            )}

            {post.vocabData.examTags && post.vocabData.examTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 pt-1">
                <span className="text-[10px] font-bold text-gray-400">বিগত পরীক্ষা:</span>
                {Array.from(new Set(post.vocabData.examTags)).map((et) => (
                  <Tag key={et} color="purple" className="text-[10px] font-bold rounded-md m-0">
                    {et}
                  </Tag>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 2. MCQ CHALLENGE */}
        {hasMcq && (
          <div className="bg-slate-50/90 p-4 rounded-2xl border border-gray-200/80 space-y-3">
            <h4 className="font-bold text-sm text-gray-900 m-0 leading-relaxed">
              {post.mcqData.question}
            </h4>

            <div className="space-y-1.5">
              {post.mcqData.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrect = opt.trim() === post.mcqData?.correctAnswer?.trim();
                const answered = selectedOption !== null;
                const percent = getVotePercent(idx);

                let btnStyle = 'bg-white border-gray-200 text-gray-800 hover:border-emerald-500';
                if (answered) {
                  if (isCorrect) {
                    btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold';
                  } else if (isSelected && !isCorrect) {
                    btnStyle = 'bg-rose-50 border-rose-400 text-rose-950 font-bold';
                  } else {
                    btnStyle = 'bg-gray-50 border-gray-200 text-gray-400 opacity-70';
                  }
                }

                return (
                  <button
                    key={idx}
                    disabled={answered}
                    onClick={() => handleSelectOption(idx)}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all relative overflow-hidden flex items-center justify-between ${btnStyle}`}
                  >
                    <span className="relative z-10 flex items-center gap-2">
                      <span className="w-4 h-4 rounded-full bg-gray-100 flex items-center justify-center text-[9px] font-bold text-gray-600">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </span>

                    {answered && (
                      <div className="relative z-10 flex items-center gap-1.5 text-xs font-bold">
                        {totalVotes > 0 && <span>{percent}%</span>}
                        {isCorrect ? (
                          <CheckCircleFilled className="text-emerald-600" />
                        ) : isSelected ? (
                          <CloseCircleFilled className="text-rose-500" />
                        ) : null}
                      </div>
                    )}

                    {answered && (
                      <div
                        className={`absolute left-0 top-0 bottom-0 ${
                          isCorrect ? 'bg-emerald-100/50' : isSelected ? 'bg-rose-100/40' : 'bg-gray-100/60'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {showExplanation && post.mcqData.explanation && (
              <div className="p-2.5 bg-emerald-50/80 border border-emerald-200 rounded-xl text-xs text-emerald-950 font-medium leading-relaxed">
                <span className="font-bold text-emerald-900 block mb-0.5">ব্যাখ্যা:</span>
                {post.mcqData.explanation}
              </div>
            )}
          </div>
        )}

        {/* 3. MICRO-LESSON / RULE (hide inline answer until user clicks reveal) */}
        {post.type === 'micro_lesson' && (() => {
          const answerMarker = 'সঠিক উত্তর:';
          const markerIdx = post.content.indexOf(answerMarker);
          if (markerIdx === -1) {
            return (
              <div className="bg-amber-50/50 border border-amber-200/80 p-4 rounded-2xl text-xs sm:text-sm text-gray-800 leading-relaxed whitespace-pre-wrap font-normal">
                {post.content}
              </div>
            );
          }
          const promptPart = post.content.slice(0, markerIdx).trimEnd();
          const answerPart = post.content.slice(markerIdx).trim();
          return (
            <div className="bg-amber-50/50 border border-amber-200/80 p-4 rounded-2xl text-xs sm:text-sm text-gray-800 leading-relaxed space-y-3 font-normal">
              <div className="whitespace-pre-wrap">{promptPart}</div>
              {!revealLessonAnswer ? (
                <button
                  type="button"
                  onClick={() => setRevealLessonAnswer(true)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] text-xs font-bold cursor-pointer border-0"
                >
                  উত্তর ও ব্যাখ্যা দেখুন
                </button>
              ) : (
                <div className="p-2.5 bg-emerald-50/90 border border-emerald-200 rounded-xl text-xs text-emerald-950 font-medium whitespace-pre-wrap">
                  {answerPart}
                </div>
              )}
            </div>
          );
        })()}

        {/* 4. USER PROGRESS */}
        {post.progressData && (
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-4 rounded-2xl space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrophyOutlined className="text-amber-300 text-xl" />
                <div>
                  <span className="text-[10px] text-emerald-200 uppercase font-black block">
                    স্টাডি মাইলস্টোন
                  </span>
                  <span className="font-black text-sm text-white">
                    {post.progressData.badgeTitle || 'সফল প্রস্তুতি অর্জন'}
                  </span>
                </div>
              </div>
              {post.progressData.streakDays && (
                <div className="flex items-center gap-1 bg-white/20 px-2 py-0.5 rounded-lg text-xs font-black">
                  <FireOutlined className="text-amber-300" />
                  <span>{post.progressData.streakDays} দিন</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 bg-white/10 p-2.5 rounded-xl text-center">
              <div>
                <span className="text-xl font-black block text-amber-300">
                  {post.progressData.wordsLearned || 35}+
                </span>
                <span className="text-[10px] text-emerald-100">শব্দ আয়ত্ত</span>
              </div>
              <div>
                <span className="text-xl font-black block text-emerald-200">
                  {post.progressData.accuracy || 92}%
                </span>
                <span className="text-[10px] text-emerald-100">নির্ভুলতা</span>
              </div>
            </div>

            {post.content && (
              <p className="text-xs text-emerald-100/90 italic m-0">&ldquo;{post.content}&rdquo;</p>
            )}
          </div>
        )}

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {Array.from(new Set(post.tags)).map((tag) => (
              <span
                key={tag}
                onClick={() => onTagClick?.(tag)}
                className="text-[10px] font-bold text-gray-500 hover:text-emerald-700 bg-gray-100 hover:bg-emerald-50 px-2 py-0.5 rounded-md cursor-pointer transition-colors whitespace-normal break-words max-w-full"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Action Rail */}
      <div className="px-4 py-2.5 bg-slate-50/90 border-t border-gray-100 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1.5">
          {/* Like */}
          <Button
            type="text"
            icon={
              isLiked ? (
                <HeartFilled className="text-rose-500 text-base" />
              ) : (
                <HeartOutlined className="text-gray-500 text-base" />
              )
            }
            onClick={handleLike}
            className="font-bold text-xs flex items-center gap-1 text-gray-700 hover:!text-rose-600 rounded-xl px-2 h-8"
          >
            {likes > 0 && likes}
          </Button>

          {/* Social Share Trigger */}
          <Button
            type="text"
            icon={<ShareAltOutlined className="text-gray-500 text-base" />}
            onClick={handleOpenShare}
            className="text-gray-600 hover:!text-gray-900 rounded-xl px-2 h-8"
            title="সোশ্যাল মিডিয়ায় শেয়ার করুন"
          />
        </div>

        <div className="flex items-center gap-2">
          {/* Save to Notebook */}
          <Button
            size="small"
            icon={savedToNotebook ? <CheckOutlined /> : <PlusOutlined />}
            loading={savingNotebook}
            onClick={handleSaveToNotebook}
            className={`text-xs font-bold rounded-xl h-8 px-2.5 ${
              savedToNotebook
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-500'
            }`}
          >
            {savedToNotebook ? 'নোটবুকে আছে' : 'নোটবুকে সেভ'}
          </Button>

          {/* Ask AI */}
          <Button
            size="small"
            icon={<RobotOutlined className="text-indigo-600" />}
            onClick={() => {
              const prompt = post.vocabData?.word
                ? `"${post.vocabData.word}" শব্দটির অর্থ, ব্যবহার ও বিগত পরীক্ষার প্রশ্ন বুঝিয়ে বলুন।`
                : post.mcqData?.question
                ? `এই প্রশ্নটির নিয়ম বুঝিয়ে বলুন: "${post.mcqData.question}"`
                : `এই টপিকের বিসিএস প্রস্তুতি টিপস দিন: "${post.title}"`;
              onAskAI?.(prompt);
            }}
            className="text-xs font-bold text-indigo-700 bg-indigo-50 border-indigo-200 rounded-xl hover:!bg-indigo-100 h-8 px-2.5"
          >
            AI ব্যাখ্যা
          </Button>
        </div>
      </div>

      {/* Social Share Modal */}
      <Modal
        open={isShareModalOpen}
        onCancel={() => setIsShareModalOpen(false)}
        footer={null}
        width={420}
        centered
        className="rounded-3xl overflow-hidden font-sans"
      >
        <div className="p-2 space-y-4">
          <div className="text-center pb-2 border-b border-gray-100">
            <h3 className="text-base font-black text-gray-900 m-0">ক্যাপসুলটি শেয়ার করুন</h3>
            <p className="text-xs text-gray-500 m-0 mt-0.5">আপনার বিসিএস ও ব্যাংক স্টাডি গ্রুপে শেয়ার করে অন্যকে সহায়তা করুন</p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {/* WhatsApp */}
            <button
              onClick={() => handleSocialShare('whatsapp')}
              className="p-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex flex-col items-center justify-center gap-1.5 transition group"
            >
              <div className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center font-black text-sm shadow-xs">
                WA
              </div>
              <span className="text-xs font-bold text-emerald-950">WhatsApp</span>
            </button>

            {/* Facebook */}
            <button
              onClick={() => handleSocialShare('facebook')}
              className="p-3 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 flex flex-col items-center justify-center gap-1.5 transition group"
            >
              <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-black text-sm shadow-xs">
                FB
              </div>
              <span className="text-xs font-bold text-blue-950">Facebook</span>
            </button>

            {/* LinkedIn */}
            <button
              onClick={() => handleSocialShare('linkedin')}
              className="p-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 flex flex-col items-center justify-center gap-1.5 transition group"
            >
              <div className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center font-black text-sm shadow-xs">
                IN
              </div>
              <span className="text-xs font-bold text-indigo-950">LinkedIn</span>
            </button>
          </div>

          <div className="space-y-2 pt-2 border-t border-gray-100">
            <Button
              block
              icon={<CopyOutlined />}
              onClick={handleCopySummary}
              className="rounded-xl h-10 font-bold text-xs bg-slate-100 hover:!bg-slate-200 border-0"
            >
              স্টাডি টেক্সট সারসংক্ষেপ কপি
            </Button>
            <Button
              block
              type="primary"
              icon={<LinkOutlined />}
              onClick={handleCopyLink}
              className="rounded-xl h-10 font-black text-xs bg-emerald-600 hover:!bg-emerald-500 border-0 shadow-xs"
            >
              সরাসরি লিংক কপি করুন
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
