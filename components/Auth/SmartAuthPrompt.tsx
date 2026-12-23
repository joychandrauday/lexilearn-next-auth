'use client';

import React, { useState, useEffect } from 'react';
import { Modal, Input, Button } from 'antd';
import {
  MailOutlined,
  GoogleOutlined,
  ThunderboltFilled,
  SafetyCertificateOutlined,
  CheckCircleFilled,
  CloseOutlined,
} from '@ant-design/icons';
import { signIn, useSession } from 'next-auth/react';
import { usePathname } from 'next/navigation';
import axios from 'axios';
import { toast } from 'sonner';
import { siteConfig, getStoredUserEmail, setStoredUserEmail } from '../../lib/config/site';
import { getCanonicalExam, getStoredDesiredExamId } from '../../lib/config/exams';
import { trackGa4Event } from '../../lib/analytics/ga4';
import { trackPixelEvent } from '../../lib/analytics/pixel';

export default function SmartAuthPrompt() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // If already authenticated via NextAuth, no prompt needed
    if (status === 'authenticated') return;

    // Only auto-show the timed modal on landing pages; never cover inner tools or reading pages.
    const autoPromptPaths = ['/', '/dashboard'];
    const allowTimedPrompt = Boolean(pathname && autoPromptPaths.includes(pathname));

    if (typeof window !== 'undefined') {
      const savedEmail = getStoredUserEmail();
      const dismissedUntil = localStorage.getItem(siteConfig.storageKeys.authDismissedUntil) || localStorage.getItem(siteConfig.storageKeys.legacyAuthDismissedUntil);

      // If user has already provided email, don't show
      if (savedEmail) return;

      // Always listen to explicit user-triggered auth requests (e.g., clicking Save to Notebook)
      const handleTriggerEvent = () => {
        if (!getStoredUserEmail()) {
          setOpen(true);
        }
      };
      window.addEventListener(siteConfig.events.requestAuth, handleTriggerEvent);
      window.addEventListener(siteConfig.events.legacyRequestAuth, handleTriggerEvent);

      // If dismissed within last 24 hours or on an inner tool/reading page, don't auto-pop
      let timer: ReturnType<typeof setTimeout> | null = null;
      if (allowTimedPrompt && !(dismissedUntil && Date.now() < Number(dismissedUntil))) {
        timer = setTimeout(() => {
          setOpen(true);
        }, 45000);
      }

      return () => {
        if (timer) clearTimeout(timer);
        window.removeEventListener(siteConfig.events.requestAuth, handleTriggerEvent);
        window.removeEventListener(siteConfig.events.legacyRequestAuth, handleTriggerEvent);
      };
    }
  }, [status, pathname]);

  const handleDismiss = () => {
    setOpen(false);
    if (typeof window !== 'undefined') {
      // Dismiss for 24 hours
      localStorage.setItem(siteConfig.storageKeys.authDismissedUntil, String(Date.now() + 24 * 60 * 60 * 1000));
      localStorage.setItem(siteConfig.storageKeys.legacyAuthDismissedUntil, String(Date.now() + 24 * 60 * 60 * 1000));
    }
  };

  const handleEmailSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email || !email.includes('@')) {
      toast.error('অনুগ্রহ করে একটি সঠিক ইমেইল অ্যাড্রেস লিখুন');
      return;
    }

    setSubmitting(true);
    const desiredExam = getCanonicalExam(getStoredDesiredExamId());
    try {
      const res = await axios.post('/api/user/lead', {
        email,
        source: 'smart_timed_prompt',
        targetExam: desiredExam.id,
      });

      if (res.data.success) {
        trackGa4Event('lead_submit', { source: 'smart_timed_prompt', target_exam: desiredExam.id });
        trackPixelEvent('Lead', { content_category: 'smart_timed_prompt' });
        if (typeof window !== 'undefined') {
          setStoredUserEmail(email.trim().toLowerCase());
        }
        toast.success('আপনার ইমেইল সফলভাবে সংরক্ষিত হয়েছে! অগ্রগতি স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।');
        setOpen(false);
      }
    } catch {
      toast.error('ইমেইল সংরক্ষণ করতে সমস্যা হয়েছে');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={handleDismiss}
      footer={null}
      centered
      closeIcon={<CloseOutlined className="text-gray-400 hover:text-gray-600" />}
      className="rounded-3xl overflow-hidden font-sans"
      width={460}
    >
      <div className="p-2">
        <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center mx-auto mb-4 text-xl">
          <ThunderboltFilled />
        </div>

        <div className="text-center mb-5">
          <h3 className="text-xl font-black text-gray-900 m-0 mb-1.5 tracking-tight">
            আপনার প্রস্তুতির অগ্রগতি ক্লাউডে রাখুন
          </h3>
          <p className="text-xs text-gray-500 m-0 leading-relaxed max-w-sm mx-auto font-medium">
            দৈনিক বিসিএস ও ব্যাংক স্পেশাল রিলস, বুকমার্ক করা শব্দভাণ্ডার এবং স্ট্রিক কোনো ডিভাইসেই যেন হারিয়ে না যায়।
          </p>
        </div>

        {/* 1. Quick Email Form */}
        <form onSubmit={handleEmailSubmit} className="space-y-3 mb-4">
          <div>
            <Input
              prefix={<MailOutlined className="text-gray-400" />}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="আপনার ইমেইল দিন (e.g. user@gmail.com)"
              className="rounded-xl h-11 text-xs border-gray-200"
            />
          </div>

          <Button
            type="primary"
            htmlType="submit"
            loading={submitting}
            block
            className="bg-emerald-700 hover:!bg-emerald-600 text-white font-black rounded-xl h-11 text-xs border-0"
          >
            ইমেইল সেভ করুন
          </Button>
        </form>

        <div className="flex items-center my-4">
          <div className="flex-1 border-t border-gray-100" />
          <span className="px-3 text-[10px] font-bold text-gray-600 uppercase">অথবা</span>
          <div className="flex-1 border-t border-gray-100" />
        </div>

        {/* 2. Google 1-Click Login */}
        <Button
          block
          icon={<GoogleOutlined />}
          onClick={() => {
            const back = encodeURIComponent(window.location.pathname + window.location.search);
            window.location.href = `/login?callbackUrl=${back}`;
          }}
          className="rounded-xl h-11 text-xs font-bold border-gray-200 text-gray-700 hover:border-gray-300 mb-3"
        >
          গুগল দিয়ে লগইন / রেজিস্ট্রেশন করুন
        </Button>

        {/* Footer notes */}
        <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-[11px] text-gray-600">
          <span className="flex items-center gap-1">
            <SafetyCertificateOutlined className="text-emerald-700" /> ১০০% স্প্যামমুক্ত নিশ্চয়তা
          </span>
          <button
            onClick={handleDismiss}
            className="text-gray-600 hover:text-gray-800 font-medium underline"
          >
            আজ আর দেখাব না
          </button>
        </div>
      </div>
    </Modal>
  );
}
