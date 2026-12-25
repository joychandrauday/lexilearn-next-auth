'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  SendOutlined,
  CloseOutlined,
  SoundOutlined,
  BulbOutlined,
  BookOutlined,
  CompassOutlined,
  UserOutlined,
  SyncOutlined,
  CopyOutlined,
  CheckOutlined,
  PlusCircleOutlined,
  DeleteOutlined,
  CheckCircleFilled,
  DownloadOutlined,
  AimOutlined,
  QuestionCircleOutlined,
  HistoryOutlined,
  StopOutlined,
  LinkOutlined,
  FlagOutlined,
  PlusOutlined,
  DownOutlined,
  UpOutlined,
} from '@ant-design/icons';
import { Button, Input, message as antMessage } from 'antd';
import MarkdownViewer from './AIChat/MarkdownViewer';
import OwlLauncherIcon from './AIChat/OwlLauncherIcon';
import OwlFloatingButton from './AIChat/OwlFloatingButton';
import { siteConfig, getStoredUserEmail, setStoredUserEmail } from '../lib/config/site';
import {
  OWL_CONTEXT_EVENT,
  getOwlContext,
  type AskOwlRequestDetail,
} from '../lib/ai/page-context';
import { hasMobileBottomNav, markPushEngaged } from '../lib/ai/push-nudges';
import type { OwlCitation, OwlPageContext, OwlQuizCard } from '../lib/ai/types';

const { TextArea } = Input;

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citations?: OwlCitation[];
  quizCard?: OwlQuizCard | null;
  savedToNotebook?: boolean;
  savedToMistake?: boolean;
}

interface SessionSummary {
  _id: string;
  title: string;
  examFocus?: string;
  surface?: string;
  lastMessageAt?: string;
  messageCount?: number;
}

const CHAT_STORAGE_KEY = 'owlprep_chat_history_v1';
const QUIZ_LETTERS = ['ক', 'খ', 'গ', 'ঘ'];

const DEFAULT_WELCOME_MESSAGE: Message = {
  id: 'welcome',
  role: 'assistant',
  content: `### স্বাগতম! আমি ${siteConfig.bot.name} (${siteConfig.bot.nameBn})\nআপনার কনটেক্সট-চালিত বিসিএস, ব্যাংক ও সরকারি চাকরির প্রস্তুতি সহকারী।\n\n• **ব্যক্তিগত বিশ্লেষণ**: আপনার দুর্বল টপিক, ভুলের খাতা ও ডেইলি প্ল্যান অনুযায়ী গাইডেন্স\n• **যাচাইকৃত তথ্য**: OwlPrep-এর লেকচার নোট, প্রশ্নব্যাংক ও সার্কুলার থেকে সরাসরি রেফারেন্স\n• **তাৎক্ষণিক কুইজ ও ব্যাখ্যা**: যেকোনো প্রশ্ন বা ভুল উত্তর নিয়ে লাইভ স্ট্রিমিং সমাধান\n\nযেকোনো বিষয়ে প্রশ্ন করুন — টু-দ্য-পয়েন্ট ও নির্ভুল ব্যাখ্যা পাবেন।`,
  timestamp: 'এখন',
};

const CATEGORY_PROMPTS = [
  {
    category: 'আমার প্রস্তুতি',
    icon: AimOutlined,
    prompts: [
      {
        label: 'দুর্বল টপিক বিশ্লেষণ',
        text: 'আমার প্র্যাকটিস হিস্ট্রি অনুযায়ী সবচেয়ে দুর্বল টপিকগুলো কী এবং আজ কীভাবে রিভিশন শুরু করব?',
      },
      {
        label: 'ভুলের রিভিশন কৌশল',
        text: 'আমার বাকি থাকা ভুলগুলো দ্রুত কাটিয়ে ওঠার জন্য একটি সংক্ষিপ্ত অ্যাকশন প্ল্যান দিন।',
      },
      {
        label: 'আজকের স্টাডি টার্গেট',
        text: 'আজকের জন্য আমার সবচেয়ে গুরুত্বপূর্ণ ৩টি প্রস্তুতি টাস্ক সাজিয়ে দিন।',
      },
    ],
  },
  {
    category: 'GK / সাধারণ জ্ঞান',
    icon: CompassOutlined,
    prompts: [
      {
        label: 'সংবিধানের প্রধান অনুচ্ছেদ',
        text: 'বিসিএস প্রিলির জন্য বাংলাদেশ সংবিধানের সবচেয়ে গুরুত্বপূর্ণ ৫টি অনুচ্ছেদ সহজ ব্যাখ্যাসহ বুঝিয়ে দিন।',
      },
      {
        label: 'মুক্তিযুদ্ধের সেক্টর কমান্ডার',
        text: '১৯৭১ সালের মহান মুক্তিযুদ্ধের প্রধান সেক্টরসমূহ ও সেক্টর কমান্ডারদের তালিকা সংক্ষেপে মনে রাখার কৌশল বলুন।',
      },
      {
        label: 'চলমান চাকরির সার্কুলার',
        text: 'বর্তমানে চলমান গুরুত্বপূর্ণ সরকারি ও ব্যাংক চাকরির সার্কুলার ও ডেডলাইনগুলো বলুন।',
      },
    ],
  },
  {
    category: 'ইংরেজি / Vocab',
    icon: BulbOutlined,
    prompts: [
      {
        label: 'Candid বনাম Cynical',
        text: 'Candid এবং Cynical শব্দের মধ্যে মূল পার্থক্য, অর্থ, নেমোনিক ও বিগত পরীক্ষার প্রশ্নসহ বুঝিয়ে দিন।',
      },
      {
        label: 'Subjunctive Mood',
        text: 'বিসিএস ও ব্যাংক পরীক্ষায় Subjunctive Mood এর নিয়ম এবং বিগত বছরের প্রশ্নসহ সংক্ষেপে বুঝিয়ে দিন।',
      },
      {
        label: 'Top 10 Prepositions',
        text: 'বিগত বিসিএস প্রিলির সবচেয়ে গুরুত্বপূর্ণ Appropriate Prepositions এবং মনে রাখার সহজ কৌশল বলুন।',
      },
    ],
  },
  {
    category: 'বাংলা ও গণিত',
    icon: BookOutlined,
    prompts: [
      {
        label: 'কুষ্মাণ্ড ও অকালপক্ব শুদ্ধ বানান',
        text: 'বাংলা একাডেমির প্রমিত নিয়মে কুষ্মাণ্ড, অকালপক্ব, সান্ত্বনা ও অপরাহ্ন বানান কীভাবে গঠিত ও ভুল এড়ানোর উপায় কী?',
      },
      {
        label: 'শতকরা ও লাভ-ক্ষতির শর্টকাট',
        text: 'বিসিএস ও ব্যাংক প্রিলির লাভ-ক্ষতি ও শতকরা অংক ১০ সেকেন্ডে করার সহজ শর্টকাট সূত্র বুঝিয়ে দিন।',
      },
      {
        label: 'Repo ও CRR কী?',
        text: 'বাংলাদেশ ব্যাংক ও ব্যাংকিং পরীক্ষার জন্য Repo Rate, Reverse Repo ও CRR এর বাস্তব উদাহরণসহ পার্থক্য বুঝিয়ে দিন।',
      },
    ],
  },
];

const SURFACE_LABEL_BN: Record<string, string> = {
  topic_hub: 'টপিক হাব',
  test_review: 'টেস্ট রিভিউ',
  test_active: 'চলমান টেস্ট (হিন্ট মোড)',
  mistake_review: 'ভুলের রিভিশন',
  daily_capsule: 'দৈনিক ক্যাপসুল',
  news_archive: 'নিউজ আর্কাইভ',
  notebook: 'নোটবুক',
  circulars: 'চাকরির সার্কুলার',
  planner: 'স্টাডি প্ল্যানার',
  focus_writing: 'ফোকাস রাইটিং',
  feed: 'প্রস্তুতি ফিড',
};

function getSurfacePrompts(ctx: OwlPageContext | null): Array<{ label: string; text: string }> {
  if (!ctx) return [];
  const topicName = ctx.topicLabelBn || ctx.entity?.title || '';
  switch (ctx.surface) {
    case 'topic_hub':
      return [
        {
          label: `${topicName || 'এই টপিক'} শর্ট নোট`,
          text: `${topicName || 'এই টপিক'} থেকে বিসিএস ও ব্যাংক পরীক্ষার সবচেয়ে গুরুত্বপূর্ণ নিয়ম, ট্র্যাপ ও মনে রাখার কৌশল দিন।`,
        },
        {
          label: 'সম্ভাব্য পরীক্ষার ফাঁদ',
          text: `${topicName || 'এই টপিক'} প্রশ্নে পরীক্ষার্থীরা সাধারণত কোথায় ভুল করে? উদাহরণসহ বুঝিয়ে দিন।`,
        },
      ];
    case 'test_review':
      return [
        {
          label: 'ভুলের কারণ বিশ্লেষণ',
          text: 'এই প্রশ্নে আমার ভুল হওয়ার মূল কারণ কী এবং সঠিক উত্তর কীভাবে আলাদা করব তা বুঝিয়ে দিন।',
        },
        {
          label: 'মনে রাখার কৌশল',
          text: 'এই প্রশ্নটির উত্তর দীর্ঘদিন মনে রাখার জন্য একটি ছোট নেমোনিক বা শর্টকাট দিন।',
        },
      ];
    case 'test_active':
      return [
        {
          label: 'কনসেপ্ট হিন্ট দিন (উত্তর ছাড়া)',
          text: 'সঠিক উত্তর না বলে এই প্রশ্নটি সমাধানের মূল নিয়ম বা সূত্রের হিন্ট দিন।',
        },
      ];
    case 'mistake_review':
      return [
        {
          label: 'ট্র্যাপ ও ব্যাখ্যা বুঝুন',
          text: 'এই প্রশ্নটি আমি আগে ভুল করেছি — এর পেছনের মূল কনসেপ্ট ও ট্র্যাপ সহজ করে বুঝিয়ে দিন।',
        },
      ];
    case 'circulars':
      return [
        {
          label: 'চলমান সার্কুলার প্রস্তুতি',
          text: 'চলমান সার্কুলারগুলোর আবেদনের শেষ তারিখ ও আমার প্রস্তুতির অগ্রাধিকার কীভাবে সাজাব?',
        },
      ];
    case 'planner':
      return [
        {
          label: 'আজকের রুটিন অপটিমাইজ',
          text: 'আমার দুর্বল টপিক ও বাকি ভুলগুলোর ওপর ভিত্তি করে আজকের স্টাডি রুটিন সাজিয়ে দিন।',
        },
      ];
    default:
      return [];
  }
}

export default function AIChatBot({
  initialOpen = false,
  initialPrompt = null,
  initialRequest = null,
}: {
  initialOpen?: boolean;
  initialPrompt?: string | null;
  initialRequest?: AskOwlRequestDetail | null;
} = {}) {
  const pathname = usePathname();
  const { data: session, status: sessionStatus } = useSession();

  const [isOpen, setIsOpen] = useState(initialOpen);
  const [activeTab, setActiveTab] = useState(0);
  const [messages, setMessages] = useState<Message[]>([DEFAULT_WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [examFocus, setExamFocus] = useState<string>('বিসিএস প্রিলি');
  const [savedPhoneOrEmail, setSavedPhoneOrEmail] = useState<string>('');
  const [includeUserContext, setIncludeUserContext] = useState(true);
  const [pageContext, setPageContext] = useState<OwlPageContext | null>(() => getOwlContext());

  // Server session persistence
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [showSessions, setShowSessions] = useState(false);

  // Mobile ergonomics: collapsible prompt tray + adaptive sheet orientation
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  // Interactive mini-quiz state per message id
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSavedMistake, setQuizSavedMistake] = useState<Record<string, boolean>>({});

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const EXAM_MODES = [
    { label: 'বিসিএস প্রিলি', tag: 'BCS' },
    { label: 'বাংলাদেশ ব্যাংক', tag: 'BANK' },
    { label: 'প্রাইমারি ও NTRCA', tag: 'DPE' },
    { label: 'সাধারণ জ্ঞান ও সংবিধান', tag: 'GK' },
  ];

  const isSignedIn = Boolean(session?.user?.email);

  // Sync page context updates from active study routes
  useEffect(() => {
    setPageContext((prev) => {
      const latest = getOwlContext();
      if (latest) return latest;
      return { route: pathname || '/', surface: 'general' };
    });

    const onContextChange = (e: Event) => {
      const detail = (e as CustomEvent<OwlPageContext | null>).detail;
      setPageContext(detail || { route: pathname || '/', surface: 'general' });
    };
    window.addEventListener(OWL_CONTEXT_EVENT, onContextChange);
    return () => window.removeEventListener(OWL_CONTEXT_EVENT, onContextChange);
  }, [pathname]);

  // Load localStorage fallback & stored contact on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem(CHAT_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          if (parsed.length > 1) {
            setShowSuggestions(false);
          }
        }
      }
    } catch {
      // ignore invalid cache
    }
    const email = getStoredUserEmail() || '';
    if (email) setSavedPhoneOrEmail(email);
  }, []);

  // Load server sessions when signed in and drawer is opened
  const fetchSessions = useCallback(async () => {
    if (!isSignedIn) return;
    try {
      const res = await fetch('/api/ai/sessions', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.sessions)) {
        setSessions(data.sessions);
      }
    } catch {
      // silent
    }
  }, [isSignedIn]);

  useEffect(() => {
    if (isOpen && sessionStatus === 'authenticated') {
      void fetchSessions();
    }
  }, [isOpen, sessionStatus, fetchSessions]);

  // Persist local cache whenever messages update
  useEffect(() => {
    if (typeof window === 'undefined' || messages.length === 0) return;
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-60)));
    } catch {
      // ignore storage quota errors
    }
  }, [messages]);

  // ESC key closes drawer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  }, [messages, isOpen]);

  const handleSend = useCallback(
    async (
      customPrompt?: string,
      opts?: { context?: OwlPageContext | null; mode?: 'chat' | 'quiz' }
    ) => {
      const textToSend = (customPrompt ?? input).trim();
      if (!textToSend || loading) return;

      // Capture lead locally if email/phone shared
      const emailMatch = textToSend.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i);
      const phoneMatch = textToSend.match(/(?:\+?880|0)1[3-9]\d{8}/);
      if (emailMatch && typeof window !== 'undefined') {
        setStoredUserEmail(emailMatch[0]);
        setSavedPhoneOrEmail(emailMatch[0]);
      } else if (phoneMatch && typeof window !== 'undefined') {
        localStorage.setItem('lexi_user_phone', phoneMatch[0]);
        setSavedPhoneOrEmail(phoneMatch[0]);
      }

      const nowTs = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const userMessage: Message = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: textToSend,
        timestamp: nowTs,
      };
      const botId = `a-${Date.now() + 1}`;
      const placeholderBot: Message = {
        id: botId,
        role: 'assistant',
        content: '',
        timestamp: nowTs,
      };

      const historyPayload = [...messages, userMessage]
        .filter((m) => m.id !== 'welcome' && !m.id.startsWith('reset-') && m.content.trim().length > 0)
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMessage, placeholderBot]);
      if (!customPrompt) setInput('');
      setShowSuggestions(false);
      setLoading(true);

      const controller = new AbortController();
      abortRef.current = controller;

      const effectiveContext: OwlPageContext = {
        ...(opts?.context || pageContext || { route: pathname || '/', surface: 'general' }),
        examFocus,
      };

      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            messages: historyPayload,
            examFocus,
            pageContext: effectiveContext,
            sessionId: currentSessionId || undefined,
            includeUserContext,
            mode: opts?.mode || 'chat',
            stream: true,
          }),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          const errText =
            errJson?.message ||
            (res.status === 429
              ? 'কিছুক্ষণ পর আবার চেষ্টা করুন — সাময়িক রেট লিমিট পূর্ণ হয়েছে।'
              : 'সার্ভারের সাথে সংযোগে সাময়িক বিলম্ব হচ্ছে।');
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botId ? { ...m, content: `### বার্তা পাঠানো যায়নি\n${errText}` } : m
            )
          );
          return;
        }

        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('text/event-stream') || !res.body) {
          const data = await res.json();
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botId
                ? {
                    ...m,
                    content: data.reply || '',
                    citations: data.citations || [],
                    quizCard: data.quizCard || null,
                  }
                : m
            )
          );
          if (data.sessionId) setCurrentSessionId(data.sessionId);
          return;
        }

        // Parse SSE stream
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulatedText = '';

        const applySseBlock = (block: string) => {
          const lines = block.split('\n');
          let eventName = 'message';
          let dataStr = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim();
            else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
          }
          if (!dataStr) return;
          try {
            const payload = JSON.parse(dataStr);
            if (eventName === 'meta') {
              if (payload.sessionId) setCurrentSessionId(payload.sessionId);
              if (payload.capturedContact?.email) setSavedPhoneOrEmail(payload.capturedContact.email);
              if (Array.isArray(payload.citations) && payload.citations.length > 0) {
                setMessages((prev) =>
                  prev.map((m) => (m.id === botId ? { ...m, citations: payload.citations } : m))
                );
              }
            } else if (eventName === 'token' && payload.delta) {
              accumulatedText += payload.delta;
              setMessages((prev) =>
                prev.map((m) => (m.id === botId ? { ...m, content: accumulatedText } : m))
              );
            } else if (eventName === 'quiz' && payload.quizCard) {
              setMessages((prev) =>
                prev.map((m) => (m.id === botId ? { ...m, quizCard: payload.quizCard } : m))
              );
            } else if (eventName === 'done') {
              if (payload.sessionId) setCurrentSessionId(payload.sessionId);
              if (Array.isArray(payload.citations)) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === botId
                      ? { ...m, citations: payload.citations, content: accumulatedText || m.content }
                      : m
                  )
                );
              }
              if (isSignedIn) void fetchSessions();
            }
          } catch {
            // ignore malformed frame
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split('\n\n');
          buffer = blocks.pop() || '';
          for (const block of blocks) {
            if (block.trim()) applySseBlock(block);
          }
        }
        if (buffer.trim()) applySseBlock(buffer);
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botId && !m.content
                ? { ...m, content: 'উত্তর তৈরি থামানো হয়েছে।' }
                : m
            )
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botId
                ? {
                    ...m,
                    content:
                      m.content ||
                      '### সংযোগে সাময়িক বিঘ্ন\nসার্ভারের সাথে সংযোগে বিলম্ব হচ্ছে। অনুগ্রহ করে একটু পর আবার চেষ্টা করুন।',
                  }
                : m
            )
          );
        }
      } finally {
        abortRef.current = null;
        setLoading(false);
      }
    },
    [
      input,
      loading,
      messages,
      pageContext,
      pathname,
      examFocus,
      currentSessionId,
      includeUserContext,
      isSignedIn,
      fetchSessions,
    ]
  );

  // Fire initialPrompt / initialRequest once if mounted from deferred trigger
  const initialPromptSentRef = useRef(false);
  useEffect(() => {
    const promptToSend = initialRequest?.prompt || initialPrompt;
    if (promptToSend && !initialPromptSentRef.current) {
      initialPromptSentRef.current = true;
      setIsOpen(true);
      const t = setTimeout(() => {
        void handleSend(promptToSend, {
          context: initialRequest?.context || getOwlContext(),
          mode: initialRequest?.mode || 'chat',
        });
      }, 150);
      return () => clearTimeout(t);
    }
  }, [initialPrompt, initialRequest, handleSend]);

  // Global event listener to open Owl AI from anywhere in the app
  useEffect(() => {
    const handleAskEvent = (e: Event) => {
      const detail = (e as CustomEvent<AskOwlRequestDetail>).detail;
      if (detail?.prompt) {
        if (detail.context) setPageContext((prev) => ({ ...(prev || {}), ...detail.context }));
        setIsOpen(true);
        setTimeout(() => {
          void handleSend(detail.prompt, {
            context: detail.context || getOwlContext(),
            mode: detail.mode || 'chat',
          });
        }, 120);
      }
    };
    window.addEventListener(siteConfig.bot.eventTrigger, handleAskEvent);
    window.addEventListener(siteConfig.bot.legacyEventTrigger, handleAskEvent);
    return () => {
      window.removeEventListener(siteConfig.bot.eventTrigger, handleAskEvent);
      window.removeEventListener(siteConfig.bot.legacyEventTrigger, handleAskEvent);
    };
  }, [handleSend]);

  const contextQuickPrompts = useMemo(() => getSurfacePrompts(pageContext), [pageContext]);

  // Hide AI floating assistant on Pomodoro focus mode (after all hooks)
  if (pathname === '/pomodoro') {
    return null;
  }

  const handleStopStreaming = () => {
    abortRef.current?.abort();
  };

  const handleNewChat = () => {
    setCurrentSessionId(null);
    setMessages([DEFAULT_WELCOME_MESSAGE]);
    setShowSessions(false);
    setShowSuggestions(true);
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify([DEFAULT_WELCOME_MESSAGE]));
    } catch {
      // ignore
    }
  };

  const handleLoadSession = async (sid: string) => {
    try {
      const res = await fetch(`/api/ai/sessions?sessionId=${encodeURIComponent(sid)}`);
      const data = await res.json();
      if (data?.success && data.session) {
        setCurrentSessionId(sid);
        if (data.session.examFocus) setExamFocus(data.session.examFocus);
        const loadedMsgs =
          Array.isArray(data.session.messages) && data.session.messages.length > 0
            ? data.session.messages
            : [DEFAULT_WELCOME_MESSAGE];
        setMessages(loadedMsgs);
        setShowSuggestions(loadedMsgs.length <= 1);
        setShowSessions(false);
      }
    } catch {
      antMessage.error('চ্যাট সেশন লোড করা যায়নি');
    }
  };

  const handleDeleteSession = async (sid: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await fetch(`/api/ai/sessions?sessionId=${encodeURIComponent(sid)}`, {
        method: 'DELETE',
      });
      setSessions((prev) => prev.filter((s) => s._id !== sid));
      if (currentSessionId === sid) handleNewChat();
      antMessage.success('সেশন মুছে ফেলা হয়েছে');
    } catch {
      antMessage.error('সেশন মুছতে সমস্যা হয়েছে');
    }
  };

  const handleExportNotes = () => {
    if (messages.length <= 1) {
      antMessage.info('ডাউনলোড করার মতো পর্যাপ্ত নোট চ্যাটে নেই');
      return;
    }
    const textContent =
      `# ${siteConfig.name} — Owl AI নোট\n` +
      `তারিখ: ${new Date().toLocaleDateString('bn-BD')}\n` +
      `ফোকাস: ${examFocus}\n\n` +
      messages
        .filter((m) => m.id !== 'welcome' && !m.id.startsWith('reset-'))
        .map(
          (m) =>
            `### ${m.role === 'user' ? 'প্রশ্ন' : `${siteConfig.bot.name} সমাধান`} (${m.timestamp}):\n${m.content}\n\n`
        )
        .join('---\n\n');

    const blob = new Blob([textContent], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${siteConfig.name}-AI-Notes-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
    antMessage.success('নোট ফাইল ডাউনলোড সম্পন্ন হয়েছে!');
  };

  const handleQuizMe = () => {
    const lastUserMsg =
      messages.filter((m) => m.role === 'user').pop()?.content ||
      pageContext?.topicLabelBn ||
      'বিসিএস ও ব্যাংক প্রস্তুতি';
    void handleSend(
      `[${examFocus} কনটেক্সচুয়াল কুইজ] "${lastUserMsg.slice(0, 100)}" বিষয়ের ওপর ১টি MCQ কুইজ দিন।`,
      { mode: 'quiz' }
    );
  };

  const handleCopy = (id: string, text: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      antMessage.success('উত্তরটি কপি করা হয়েছে');
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleClearChat = () => {
    const resetMsg: Message = {
      id: `reset-${Date.now()}`,
      role: 'assistant',
      content: `### চ্যাট রিস্টার্ট সম্পন্ন\nনতুন কোনো সাধারণ জ্ঞান, সংবিধান, গণিত শর্টকাট, বাংলা বা ইংরেজি প্রশ্ন থাকলে লিখুন।`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setCurrentSessionId(null);
    setMessages([resetMsg]);
    setShowSuggestions(true);
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify([resetMsg]));
    } catch {
      // ignore
    }
    antMessage.success('চ্যাট হিস্ট্রি রিসেট করা হয়েছে');
  };

  const handleSaveToNotebook = async (msg: Message) => {
    try {
      const storedEmail = getStoredUserEmail();
      const userEmail =
        session?.user?.email || savedPhoneOrEmail || storedEmail || `learner@${siteConfig.links.domain}`;

      const lines = msg.content.split('\n').filter((l) => l.trim().length > 0);
      const firstLine = (lines[0] || '').replace(/^[#\*\s\-]+/, '').trim();
      const title = firstLine.slice(0, 50) || 'Owl AI নোট';

      const lower = msg.content.toLowerCase();
      let detectedSubject: 'english' | 'bangla' | 'gk' | 'math' | 'science_it' = 'gk';
      if (
        lower.includes('synonym') ||
        lower.includes('antonym') ||
        lower.includes('vocabulary') ||
        lower.includes('preposition')
      ) {
        detectedSubject = 'english';
      } else if (
        lower.includes('বানান') ||
        lower.includes('বাগধারা') ||
        lower.includes('কারক') ||
        lower.includes('সমাস') ||
        lower.includes('সাহিত্য')
      ) {
        detectedSubject = 'bangla';
      } else if (
        lower.includes('শতকরা') ||
        lower.includes('লাভ-ক্ষতি') ||
        lower.includes('গণিত') ||
        lower.includes('সুদকষা')
      ) {
        detectedSubject = 'math';
      } else if (lower.includes('আইসিটি') || lower.includes('কম্পিউটার') || lower.includes('বিজ্ঞান')) {
        detectedSubject = 'science_it';
      }

      const res = await axios.post('/api/user/notebook', {
        userEmail,
        email: userEmail,
        title,
        itemType: 'topic',
        subject: detectedSubject,
        category: `${siteConfig.bot.name} • ${examFocus}`,
        content: msg.content,
        mnemonic: `${siteConfig.bot.name} এআই এক্সাম হাই-ইল্ড সামারি`,
        tags: ['এআই নোট', examFocus, pageContext?.topicLabelBn || 'বিসিএস/ব্যাংক'],
        targetExam: examFocus,
        priority: 'high',
      });

      if (res.data?.success) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, savedToNotebook: true } : m))
        );
        antMessage.success('নোটবুকে সফলভাবে সংরক্ষণ করা হয়েছে!');
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(siteConfig.events.notebookUpdated));
          window.dispatchEvent(new CustomEvent(siteConfig.events.legacyNotebookUpdated));
        }
      } else {
        throw new Error(res.data?.message || 'সংরক্ষণ ব্যর্থ হয়েছে');
      }
    } catch {
      antMessage.error('নোটবুকে সেভ করতে লগইন করুন বা আবার চেষ্টা করুন।');
    }
  };

  const handleSaveMistake = async (payload: {
    msgId: string;
    title: string;
    correctMeaning: string;
    userFailedAnswer?: string;
    sourceId?: string | null;
    topic?: string | null;
    notes?: string;
    fromQuiz?: boolean;
  }) => {
    try {
      const res = await fetch('/api/ai/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_mistake',
          title: payload.title,
          correctMeaning: payload.correctMeaning,
          userFailedAnswer: payload.userFailedAnswer || '',
          questionSourceId: payload.sourceId || '',
          topic: payload.topic || pageContext?.topicKey || '',
          subject: pageContext?.subjectKey || '',
          exam: pageContext?.categorySlug || examFocus,
          notes: payload.notes || '',
          itemType: 'mcq',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        antMessage.error(data?.message || 'ভুলের খাতায় সেভ করতে লগইন করুন');
        return;
      }
      if (payload.fromQuiz) {
        setQuizSavedMistake((prev) => ({ ...prev, [payload.msgId]: true }));
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === payload.msgId ? { ...m, savedToMistake: true } : m))
        );
      }
      antMessage.success('ভুলের খাতায় (SM-2 রিভিশন) যুক্ত হয়েছে!');
    } catch {
      antMessage.error('ভুলের খাতায় সেভ করা যায়নি');
    }
  };

  const playTTS = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const cleanText = text.replace(/[#\*`_\[\]]/g, ' ');
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = 'bn-BD';
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    }
  };

  const activeSurfaceLabel =
    SURFACE_LABEL_BN[pageContext?.surface || 'general'] || null;

  const bottomNavVisible = hasMobileBottomNav(pathname);

  return (
    <>
      {!isOpen && (
        <OwlFloatingButton
          hasBottomNav={bottomNavVisible}
          onClick={() => {
            markPushEngaged();
            setIsOpen(true);
          }}
        />
      )}

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden font-sans flex items-end sm:items-stretch justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px] transition-opacity cursor-pointer"
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={siteConfig.bot.name}
              initial={isMobileViewport ? { y: '100%' } : { x: '100%' }}
              animate={isMobileViewport ? { y: 0 } : { x: 0 }}
              exit={isMobileViewport ? { y: '100%' } : { x: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 320 }}
              className="relative z-10 w-full h-[94dvh] max-h-[94dvh] sm:h-[calc(100dvh-24px)] sm:max-h-[calc(100dvh-24px)] sm:my-3 sm:mr-3 sm:w-[460px] md:w-[500px] bg-white shadow-2xl border-t sm:border border-slate-200/80 rounded-t-[24px] sm:rounded-3xl flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="px-3.5 pt-2 pb-3 sm:py-3.5 bg-gradient-to-br from-[#0B221F] via-[#0F2F2A] to-[#0B4A42] text-white shrink-0 border-b border-emerald-900/40">
                {/* Mobile Bottom-Sheet Drag Handle Pill */}
                <div className="sm:hidden w-10 h-1 rounded-full bg-white/30 mx-auto mb-2" aria-hidden="true" />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-300/30 flex items-center justify-center shrink-0 text-emerald-200 shadow-inner">
                      <OwlLauncherIcon size={22} variant="avatar" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-black text-sm text-white m-0 tracking-tight truncate">
                          {siteConfig.bot.name}
                        </h3>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-400/15 text-emerald-200 border border-emerald-400/25 shrink-0">
                          স্মার্ট মেন্টর
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-emerald-200/90 font-medium truncate">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                        <span className="truncate">
                          {isSignedIn
                            ? `প্রোফাইল যুক্ত · ${session?.user?.email}`
                            : 'গেস্ট প্রিভিউ মোড'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {isSignedIn && (
                      <Button
                        type="text"
                        icon={<HistoryOutlined className="text-slate-200 hover:text-emerald-300 text-sm" />}
                        onClick={() => setShowSessions((v) => !v)}
                        title="পুরোনো চ্যাট সেশন"
                        aria-label="পুরোনো চ্যাট সেশন"
                        className="hover:!bg-white/10 rounded-xl !text-white !w-9 !h-9 flex items-center justify-center"
                      />
                    )}
                    <Button
                      type="text"
                      icon={<PlusOutlined className="text-slate-200 hover:text-emerald-300 text-sm" />}
                      onClick={handleNewChat}
                      title="নতুন চ্যাট"
                      aria-label="নতুন চ্যাট"
                      className="hover:!bg-white/10 rounded-xl !text-white !w-9 !h-9 flex items-center justify-center"
                    />
                    <Button
                      type="text"
                      icon={<DownloadOutlined className="text-slate-200 hover:text-emerald-300 text-sm" />}
                      onClick={handleExportNotes}
                      title="নোট ডাউনলোড (.md)"
                      aria-label="নোট ডাউনলোড"
                      className="hidden xs:inline-flex sm:inline-flex hover:!bg-white/10 rounded-xl !text-white !w-9 !h-9 items-center justify-center"
                    />
                    <Button
                      type="text"
                      icon={<DeleteOutlined className="text-slate-200 hover:text-rose-300 text-sm" />}
                      onClick={handleClearChat}
                      title="রিসেট"
                      aria-label="রিসেট"
                      className="hover:!bg-white/10 rounded-xl !text-white !w-9 !h-9 flex items-center justify-center"
                    />
                    <Button
                      type="text"
                      icon={<CloseOutlined className="text-white text-base hover:text-rose-300" />}
                      onClick={() => setIsOpen(false)}
                      title="বন্ধ করুন (Esc)"
                      aria-label="ড্রয়ার বন্ধ করুন"
                      className="hover:!bg-white/15 rounded-xl !text-white !w-9 !h-9 flex items-center justify-center ml-0.5"
                    />
                  </div>
                </div>
              </div>

              {/* Server Session Switcher Drawer */}
              {showSessions && isSignedIn && (
                <div className="bg-slate-900 text-white border-b border-slate-800 px-3.5 py-2.5 max-h-48 overflow-y-auto shrink-0 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-300 font-bold mb-1">
                    <span>সাম্প্রতিক আলোচনা ({sessions.length})</span>
                    <button
                      type="button"
                      onClick={handleNewChat}
                      className="text-emerald-400 hover:underline cursor-pointer"
                    >
                      + নতুন চ্যাট
                    </button>
                  </div>
                  {sessions.length === 0 ? (
                    <p className="text-xs text-slate-400 m-0">এখনো কোনো সংরক্ষিত সেশন নেই।</p>
                  ) : (
                    sessions.map((s) => (
                      <div
                        key={s._id}
                        onClick={() => handleLoadSession(s._id)}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs cursor-pointer transition ${
                          currentSessionId === s._id
                            ? 'bg-emerald-600/30 border border-emerald-500/40'
                            : 'bg-slate-800/80 hover:bg-slate-800'
                        }`}
                      >
                        <div className="truncate">
                          <div className="font-bold truncate">{s.title}</div>
                          <div className="text-[10px] text-slate-400">
                            {s.examFocus || 'BCS'} · {s.messageCount || 0} বার্তা
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSession(s._id, e)}
                          className="text-slate-400 hover:text-rose-400 p-1.5 cursor-pointer"
                          title="মুছুন"
                          aria-label="সেশন মুছুন"
                        >
                          <DeleteOutlined />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Compact Unified Focus & Context Control Strip */}
              <div className="bg-[#0D2B27] text-white border-b border-emerald-950/60 shrink-0">
                <div className="px-3 py-1.5 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[10px] font-bold text-emerald-300/80 shrink-0 flex items-center gap-1 mr-0.5">
                      <AimOutlined />
                    </span>
                    {EXAM_MODES.map((m, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setExamFocus(m.label)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold transition shrink-0 cursor-pointer touch-manipulation ${
                          examFocus === m.label
                            ? 'bg-emerald-400 text-slate-950 font-black'
                            : 'bg-white/10 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleQuizMe}
                    disabled={loading}
                    className="text-[10px] font-bold text-amber-200 hover:text-amber-100 bg-amber-500/15 border border-amber-400/35 px-2.5 py-1 rounded-lg shrink-0 flex items-center gap-1 transition cursor-pointer disabled:opacity-50 touch-manipulation"
                    title="বর্তমান কনটেক্সট বা দুর্বল টপিকে কুইজ দিন"
                  >
                    <QuestionCircleOutlined />
                    <span>কুইজ</span>
                  </button>
                </div>

                {/* Slim Context & Suggestions Toggle Row */}
                <div className="bg-[#091E1B] px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] border-t border-white/5">
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    {activeSurfaceLabel ? (
                      <span className="bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0">
                        {activeSurfaceLabel}
                      </span>
                    ) : (
                      <span className="text-emerald-400 text-[10px] font-bold shrink-0">কনটেক্সট:</span>
                    )}
                    <span className="truncate text-slate-300 font-medium text-[11px]">
                      {pageContext?.topicLabelBn ||
                        pageContext?.entity?.title ||
                        'প্রোফাইল ও নোটবুক গ্রাউন্ডিং'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isSignedIn && (
                      <button
                        type="button"
                        onClick={() => setIncludeUserContext((v) => !v)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer touch-manipulation ${
                          includeUserContext
                            ? 'bg-emerald-600/25 border-emerald-400/40 text-emerald-200'
                            : 'bg-slate-800 border-slate-700 text-slate-400'
                        }`}
                        title="আপনার দুর্বল টপিক ও ভুলের খাতা যুক্ত থাকবে কি না"
                      >
                        {includeUserContext ? 'পার্সোনাল: চালু' : 'পার্সোনাল: বন্ধ'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowSuggestions((v) => !v)}
                      aria-expanded={showSuggestions}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/10 hover:bg-white/15 text-emerald-100 border border-white/10 transition cursor-pointer touch-manipulation"
                    >
                      <span>সাজেশন</span>
                      {showSuggestions ? (
                        <UpOutlined className="text-[9px]" />
                      ) : (
                        <DownOutlined className="text-[9px]" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Collapsible Quick Prompts Drawer (auto-collapsed once chat starts on mobile) */}
              {showSuggestions && (
                <div className="bg-slate-50 border-b border-slate-200 shrink-0">
                  {contextQuickPrompts.length > 0 && (
                    <div className="px-3 pt-2 pb-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                      <span className="text-[10px] font-black text-emerald-800 shrink-0">
                        এই পেজ:
                      </span>
                      {contextQuickPrompts.map((qp, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void handleSend(qp.text)}
                          disabled={loading}
                          className="shrink-0 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 text-emerald-900 px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer touch-manipulation"
                        >
                          {qp.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-1 px-3 pt-2 pb-1 overflow-x-auto no-scrollbar">
                    {CATEGORY_PROMPTS.map((cat, idx) => {
                      const isActive = activeTab === idx;
                      const IconComponent = cat.icon;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setActiveTab(idx)}
                          className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer touch-manipulation ${
                            isActive
                              ? 'bg-emerald-700 text-white shadow-xs'
                              : 'bg-white text-slate-600 hover:text-emerald-700 hover:bg-slate-100 border border-slate-200'
                          }`}
                        >
                          <IconComponent className={isActive ? 'text-white' : 'text-emerald-600'} />
                          <span>{cat.category}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="px-3 pb-2 pt-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {CATEGORY_PROMPTS[activeTab].prompts.map((p, pIdx) => (
                      <button
                        key={pIdx}
                        type="button"
                        onClick={() => void handleSend(p.text)}
                        disabled={loading}
                        className="shrink-0 bg-white border border-slate-200 hover:border-emerald-500 hover:text-emerald-700 px-2.5 py-1 rounded-xl text-[11px] font-semibold text-slate-700 transition shadow-2xs hover:bg-emerald-50/50 cursor-pointer touch-manipulation"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Messages Body */}
              <div className="flex-1 min-h-0 px-3 py-3.5 sm:p-4 overflow-y-auto overflow-x-hidden space-y-3.5 bg-[#F8FAF9]">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const quiz = msg.quizCard;
                  const pickedIdx = quizAnswers[msg.id];
                  const quizAnswered = quiz && pickedIdx !== undefined;
                  const quizWrong = quizAnswered && pickedIdx !== quiz.correctIndex;

                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2 sm:gap-2.5 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      <div
                        className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold shadow-xs mt-0.5 ${
                          isUser
                            ? 'bg-emerald-700 text-white'
                            : 'bg-[#0F2F2A] text-emerald-300 border border-emerald-800/40'
                        }`}
                      >
                        {isUser ? (
                          <UserOutlined />
                        ) : (
                          <OwlLauncherIcon size={17} variant="avatar" />
                        )}
                      </div>

                      <div className={`min-w-0 max-w-[87%] sm:max-w-[85%] space-y-1.5 ${isUser ? 'items-end' : ''}`}>
                        <div
                          className={`px-3.5 py-3 rounded-2xl shadow-2xs break-words ${
                            isUser
                              ? 'bg-[#0F766E] text-white rounded-tr-sm font-medium text-[13px] sm:text-sm leading-relaxed'
                              : 'bg-white text-slate-800 border border-[#E3E8E5] rounded-tl-sm font-normal text-[13px] sm:text-sm'
                          }`}
                        >
                          {isUser ? (
                            <div className="whitespace-pre-wrap">{msg.content}</div>
                          ) : msg.content ? (
                            <MarkdownViewer content={msg.content} />
                          ) : (
                            <span className="text-xs text-slate-400 animate-pulse">
                              উত্তর তৈরি হচ্ছে...
                            </span>
                          )}

                          {/* Interactive Mini-Quiz Card */}
                          {!isUser && quiz && (
                            <div className="mt-3 pt-3 border-t border-slate-200 space-y-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {quiz.examTag && (
                                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    {quiz.examTag}
                                  </span>
                                )}
                                {quiz.topicLabelBn && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                    {quiz.topicLabelBn}
                                  </span>
                                )}
                              </div>
                              <p className="m-0 font-bold text-slate-900 text-[13px] sm:text-sm leading-relaxed">
                                {quiz.question}
                              </p>
                              <div className="grid grid-cols-1 gap-1.5">
                                {quiz.options.map((opt, oi) => {
                                  let cls =
                                    'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800';
                                  if (quizAnswered) {
                                    if (oi === quiz.correctIndex) {
                                      cls =
                                        'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold';
                                    } else if (oi === pickedIdx) {
                                      cls =
                                        'border-rose-400 bg-rose-50 text-rose-900 font-bold';
                                    } else {
                                      cls = 'border-slate-100 bg-slate-50 text-slate-400';
                                    }
                                  }
                                  return (
                                    <button
                                      key={oi}
                                      type="button"
                                      disabled={Boolean(quizAnswered)}
                                      onClick={() =>
                                        setQuizAnswers((prev) => ({ ...prev, [msg.id]: oi }))
                                      }
                                      className={`text-left text-xs px-3 py-2.5 rounded-xl border transition flex items-center gap-2 cursor-pointer disabled:cursor-default touch-manipulation ${cls}`}
                                    >
                                      <span className="w-5 h-5 shrink-0 rounded-full border border-current text-[10px] font-black flex items-center justify-center">
                                        {QUIZ_LETTERS[oi] || oi + 1}
                                      </span>
                                      <span className="min-w-0 break-words">{opt}</span>
                                    </button>
                                  );
                                })}
                              </div>

                              {quizAnswered && (
                                <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-2.5 text-xs space-y-1.5">
                                  <div className="font-black text-slate-900">
                                    {quizWrong
                                      ? `ভুল উত্তর — সঠিক উত্তর: ${quiz.options[quiz.correctIndex]}`
                                      : 'সঠিক উত্তর!'}
                                  </div>
                                  {quiz.explanationBn && (
                                    <p className="m-0 text-slate-700 leading-relaxed">
                                      {quiz.explanationBn}
                                    </p>
                                  )}
                                  {quiz.trapNote && (
                                    <p className="m-0 text-amber-900 font-semibold">
                                      [ট্র্যাপ] {quiz.trapNote}
                                    </p>
                                  )}
                                  {quizWrong && (
                                    <button
                                      type="button"
                                      disabled={Boolean(quizSavedMistake[msg.id])}
                                      onClick={() =>
                                        handleSaveMistake({
                                          msgId: msg.id,
                                          title: quiz.question,
                                          correctMeaning: quiz.options[quiz.correctIndex],
                                          userFailedAnswer: quiz.options[pickedIdx],
                                          sourceId: quiz.sourceId,
                                          topic: quiz.topicKey,
                                          notes: quiz.explanationBn,
                                          fromQuiz: true,
                                        })
                                      }
                                      className="mt-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 disabled:bg-emerald-600 cursor-pointer touch-manipulation"
                                    >
                                      <FlagOutlined />
                                      <span>
                                        {quizSavedMistake[msg.id]
                                          ? 'ভুলের খাতায় সেভড'
                                          : 'ভুলের খাতায় যোগ করুন'}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Verified OwlPrep Citations */}
                          {!isUser && Array.isArray(msg.citations) && msg.citations.length > 0 && (
                            <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                              <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                                <LinkOutlined /> যাচাইকৃত সূত্র:
                              </span>
                              {msg.citations.map((cit, ci) => (
                                <Link
                                  key={`${msg.id}-cit-${ci}`}
                                  href={cit.href}
                                  onClick={() => setIsOpen(false)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-[10px] text-emerald-900 hover:bg-emerald-100 no-underline max-w-full min-w-0"
                                >
                                  <span className="shrink-0 max-w-[115px] truncate rounded-md bg-emerald-100/90 px-1.5 py-0.5 font-bold text-emerald-800">
                                    {cit.badge}
                                  </span>
                                  <span className="min-w-0 truncate font-medium text-slate-700">
                                    {cit.title}
                                  </span>
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Mobile-Friendly Pill Action Bar */}
                        <div
                          className={`flex items-center gap-2 text-[11px] text-slate-400 px-0.5 flex-wrap ${
                            isUser ? 'justify-end' : 'justify-between'
                          }`}
                        >
                          <span className="text-[10px]">{msg.timestamp}</span>

                          {!isUser && msg.content && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() => handleCopy(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 min-h-[28px] px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] text-slate-600 hover:text-emerald-700 hover:border-emerald-300 font-medium transition cursor-pointer touch-manipulation"
                                title="উত্তর কপি করুন"
                              >
                                {copiedId === msg.id ? (
                                  <CheckOutlined className="text-emerald-600" />
                                ) : (
                                  <CopyOutlined />
                                )}
                                <span>{copiedId === msg.id ? 'কপিড' : 'কপি'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => playTTS(msg.content)}
                                className="inline-flex items-center gap-1 min-h-[28px] px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] text-slate-600 hover:text-emerald-700 hover:border-emerald-300 font-medium transition cursor-pointer touch-manipulation"
                                title="উচ্চারণ শুনুন"
                              >
                                <SoundOutlined />
                                <span>শুনুন</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleSaveToNotebook(msg)}
                                className={`inline-flex items-center gap-1 min-h-[28px] px-2 py-0.5 rounded-full border text-[11px] font-semibold transition cursor-pointer touch-manipulation ${
                                  msg.savedToNotebook
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700 font-bold'
                                    : 'bg-white border-slate-200 text-slate-600 hover:text-emerald-700 hover:border-emerald-300'
                                }`}
                                title="নোটবুকে সেভ করুন"
                              >
                                <PlusCircleOutlined />
                                <span>{msg.savedToNotebook ? 'সেভড' : 'নোটবুক'}</span>
                              </button>

                              {msg.id !== 'welcome' && !msg.id.startsWith('reset-') && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleSaveMistake({
                                      msgId: msg.id,
                                      title:
                                        msg.content
                                          .split('\n')[0]
                                          ?.replace(/^[#\*\s\-]+/, '')
                                          .slice(0, 100) || 'Owl AI নোট',
                                      correctMeaning: msg.content.slice(0, 500),
                                      notes: 'Owl AI আলোচনা থেকে সংরক্ষিত',
                                    })
                                  }
                                  disabled={Boolean(msg.savedToMistake)}
                                  className={`inline-flex items-center gap-1 min-h-[28px] px-2 py-0.5 rounded-full border text-[11px] font-semibold transition cursor-pointer touch-manipulation ${
                                    msg.savedToMistake
                                      ? 'bg-rose-50 border-rose-300 text-rose-700 font-bold'
                                      : 'bg-white border-slate-200 text-slate-600 hover:text-rose-600 hover:border-rose-300'
                                  }`}
                                  title="ভুলের খাতায় (SM-2) রাখুন"
                                >
                                  <FlagOutlined />
                                  <span>{msg.savedToMistake ? 'রিভিশনে যুক্ত' : 'ভুলের খাতা'}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {loading && (
                  <div className="flex items-center justify-between gap-2.5 text-xs text-slate-700 bg-white px-3.5 py-2.5 rounded-2xl border border-slate-200 w-fit shadow-xs">
                    <span className="flex items-center gap-2">
                      <SyncOutlined spin className="text-emerald-600 text-sm" />
                      <span className="font-semibold">{siteConfig.bot.name} লিখছে...</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleStopStreaming}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-700 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 cursor-pointer touch-manipulation"
                    >
                      <StopOutlined /> থামান
                    </button>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Mobile-Friendly Safe-Area Input Composer (16px prevents iOS Safari input auto-zoom) */}
              <div className="px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-white border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,0.05)] shrink-0">
                <div className="flex items-end gap-2 rounded-2xl bg-slate-50 border border-slate-200 focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-600/15 transition-all p-1.5">
                  <TextArea
                    rows={1}
                    autoSize={{ minRows: 1, maxRows: 4 }}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder="যেকোনো প্রশ্ন লিখুন..."
                    className="flex-1 font-medium text-[16px] sm:text-sm resize-none py-1.5 px-2 !border-0 !shadow-none !bg-transparent focus:!shadow-none"
                    disabled={loading}
                  />
                  {loading ? (
                    <Button
                      type="default"
                      onClick={handleStopStreaming}
                      icon={<StopOutlined />}
                      aria-label="উত্তর থামান"
                      className="!bg-rose-50 !border-rose-200 !text-rose-600 hover:!bg-rose-100 font-bold rounded-xl !h-10 !w-10 flex items-center justify-center shrink-0"
                    />
                  ) : (
                    <Button
                      type="primary"
                      onClick={() => void handleSend()}
                      disabled={!input.trim()}
                      icon={<SendOutlined />}
                      aria-label="বার্তা পাঠান"
                      className="!bg-[#0F766E] hover:!bg-[#0B5A54] disabled:!bg-slate-200 disabled:!text-slate-400 font-bold rounded-xl !h-10 !w-10 flex items-center justify-center border-none shrink-0"
                    />
                  )}
                </div>

                <div className="flex justify-between items-center text-[10px] text-slate-400 pt-1.5 px-1">
                  <span className="flex items-center gap-1 truncate">
                    {savedPhoneOrEmail || session?.user?.email ? (
                      <>
                        <CheckCircleFilled className="text-emerald-600 text-[10px] shrink-0" />
                        <span className="truncate">
                          {isSignedIn ? 'ক্লাউড সিঙ্কড' : savedPhoneOrEmail}
                        </span>
                      </>
                    ) : (
                      <span>লোকাল স্টোরেজে সংরক্ষিত</span>
                    )}
                  </span>
                  <span className="hidden sm:inline shrink-0">Enter চেপে পাঠান · Esc বন্ধ করুন</span>
                  {!isSignedIn && (
                    <span className="sm:hidden shrink-0 text-amber-700 font-medium">
                      লগইনে হিস্ট্রি সেভ হয়
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
