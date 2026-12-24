'use client';

import { signIn, useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState, Suspense } from 'react';
import { Button, Card, Spin, Input, Tabs, Select } from 'antd';
import { GoogleOutlined, MailOutlined, LockOutlined, UserOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { registerUser } from '../../actions/auth.actions';
import { toast } from 'sonner';
import { trackGa4Event } from '../../lib/analytics/ga4';
import { trackPixelEvent } from '../../lib/analytics/pixel';
import { CANONICAL_EXAMS, getCanonicalExam, getStoredDesiredExamId } from '../../lib/config/exams';

function LoginContent() {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || '/dashboard';
  const emailHint = searchParams.get('email') || '';

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [submitting, setSubmitting] = useState(false);

  // Login form state
  const [loginEmail, setLoginEmail] = useState(emailHint);
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState(emailHint);
  const [regPassword, setRegPassword] = useState('');
  const [regTargetExam, setRegTargetExam] = useState('বিসিএস প্রিলিমিনারি (BCS)');

  useEffect(() => {
    const storedId = getStoredDesiredExamId();
    if (storedId) {
      setRegTargetExam(getCanonicalExam(storedId).labelBn);
    }
  }, []);

  useEffect(() => {
    if (status === 'authenticated') {
      router.push(callbackUrl);
    }
  }, [status, router, callbackUrl]);

  if (status === 'loading') {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) {
      toast.error('ইমেইল ও পাসওয়ার্ড দিন');
      return;
    }

    setSubmitting(true);
    try {
      const res = await signIn('credentials', {
        redirect: false,
        email: loginEmail,
        password: loginPassword,
        callbackUrl,
      });

      if (res?.error) {
        toast.error('ভুল ইমেইল বা পাসওয়ার্ড। আবার চেষ্টা করুন।');
      } else {
        trackGa4Event('login', { method: 'credentials' });
        toast.success('লগইন সফল হয়েছে!');
        router.push(callbackUrl);
      }
    } catch (err) {
      toast.error('লগইনে সমস্যা হয়েছে — আবার চেষ্টা করুন');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regEmail || !regPassword) {
      toast.error('ইমেইল ও পাসওয়ার্ড দরকার');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerUser({
        name: regName,
        email: regEmail,
        password: regPassword,
        targetExam: regTargetExam,
      });

      if (!res.success) {
        toast.error(res.error || 'রেজিস্ট্রেশন হয়নি — আবার চেষ্টা করো');
      } else {
        const regDedupeKey = `owl_signup_${regEmail.trim().toLowerCase()}`;
        let alreadyTracked = false;
        try {
          alreadyTracked = Boolean(sessionStorage.getItem(regDedupeKey));
          sessionStorage.setItem(regDedupeKey, '1');
        } catch {
          /* ignore */
        }
        if (!alreadyTracked) {
          trackGa4Event('signup', { method: 'credentials', target_exam: regTargetExam });
          trackPixelEvent('CompleteRegistration', { method: 'credentials' });
        }
        toast.success('রেজিস্ট্রেশন হয়ে গেছে! লগইন করা হচ্ছে…');
        // Auto login with credentials
        const loginRes = await signIn('credentials', {
          redirect: false,
          email: regEmail,
          password: regPassword,
          callbackUrl: '/onboarding',
        });

        if (loginRes?.ok) {
          router.push('/onboarding');
        } else {
          setTab('login');
          setLoginEmail(regEmail);
        }
      }
    } catch (err) {
      toast.error('রেজিস্ট্রেশনে সমস্যা হয়েছে — আবার চেষ্টা করো');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-8 font-sans">
      <Card className="w-full max-w-md p-6 sm:p-8 rounded-3xl shadow-xl border border-gray-100">
        <div className="text-center mb-6">
          <div className="w-16 h-16 relative flex items-center justify-center mx-auto mb-3 rounded-2xl overflow-hidden shadow-lg p-1 bg-slate-50 border border-slate-100">
            <Image
              src="/iconflat.png"
              alt="OwlPrep Logo"
              width={64}
              height={64}
              className="object-contain w-full h-full"
              priority
            />
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-800">
            {callbackUrl.startsWith('/profile')
              ? 'আপনার প্রোফাইলে লগইন করুন'
              : 'OwlPrep লগইন / রেজিস্ট্রেশন'}
          </h1>
          <p className="text-sm text-gray-600 font-medium mt-2 leading-relaxed">
            {callbackUrl.startsWith('/profile')
              ? 'আপনার প্রোফাইল, লক্ষ্য পরীক্ষা, স্কোর, স্ট্রিক, নোটবুক ও ভুলের খাতা দেখতে লগইন বা রেজিস্ট্রেশন করুন।'
              : 'লগইন করলে আপনার স্কোর ও স্ট্রিক সংরক্ষিত থাকবে — নোটবুক ও ভুলের খাতাও থাকবে আপনার অ্যাকাউন্টে।'}
          </p>
          <p className="text-[11px] text-gray-500 mt-1">
            সব পড়া গেস্ট হিসেবেই ফ্রি; অ্যাকাউন্ট শুধু আপনার অগ্রগতি ধরে রাখে।
          </p>
        </div>

        <Button
          type="default"
          size="large"
          block
          icon={<GoogleOutlined className="text-red-500 text-lg" />}
          onClick={() => {
            signIn('google', { callbackUrl });
          }}
          className="h-12 rounded-xl font-bold text-gray-700 shadow-sm border-gray-300 hover:border-emerald-500 mb-5 flex items-center justify-center gap-2"
        >
          গুগল দিয়ে লগইন / রেজিস্ট্রেশন করুন
        </Button>

        <div className="relative flex py-2 items-center mb-4">
          <div className="flex-grow border-t border-gray-200"></div>
          <span className="flex-shrink mx-4 text-xs font-semibold text-gray-400 uppercase">অথবা ইমেইল দিয়ে</span>
          <div className="flex-grow border-t border-gray-200"></div>
        </div>

        <Tabs
          activeKey={tab}
          onChange={(k) => setTab(k as 'login' | 'register')}
          centered
          className="mb-4"
          items={[
            { key: 'login', label: 'লগইন' },
            { key: 'register', label: 'রেজিস্ট্রেশন' },
          ]}
        />

        {tab === 'login' ? (
          <form onSubmit={handleCredentialsLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">ইমেইল ঠিকানা</label>
              <Input
                size="large"
                prefix={<MailOutlined className="text-gray-400 mr-1" />}
                type="email"
                placeholder="name@example.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
                className="rounded-xl"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-gray-700">আপনার পাসওয়ার্ড</label>
                <a
                  href="mailto:support@growwithowl.com?subject=OwlPrep%20Password%20Reset"
                  onClick={(e) => {
                    e.preventDefault();
                    toast.info('পাসওয়ার্ড ভুলে গেলে একই ইমেইল দিয়ে "গুগল দিয়ে লগইন" ব্যবহার করুন অথবা support@growwithowl.com-এ মেইল করুন।');
                  }}
                  className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 underline"
                >
                  পাসওয়ার্ড ভুলে গেছেন?
                </a>
              </div>
              <Input.Password
                size="large"
                prefix={<LockOutlined className="text-gray-400 mr-1" />}
                placeholder="আপনার পাসওয়ার্ড"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
                className="rounded-xl"
              />
            </div>

            <Button
              type="primary"
              size="large"
              block
              htmlType="submit"
              loading={submitting}
              icon={<ArrowRightOutlined />}
              className="bg-emerald-600 hover:!bg-emerald-700 h-12 rounded-xl font-bold text-base shadow-md mt-2"
            >
              লগইন করুন
            </Button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">আপনার নাম</label>
              <Input
                size="large"
                prefix={<UserOutlined className="text-gray-400 mr-1" />}
                placeholder="আপনার পুরো নাম"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                required
                className="rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">ইমেইল ঠিকানা</label>
              <Input
                size="large"
                prefix={<MailOutlined className="text-gray-400 mr-1" />}
                type="email"
                placeholder="name@example.com"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                required
                className="rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">আপনার পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label>
              <Input.Password
                size="large"
                prefix={<LockOutlined className="text-gray-400 mr-1" />}
                placeholder="একটি পাসওয়ার্ড দিন"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                required
                className="rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">আপনার টার্গেট পরীক্ষা</label>
              <Select
                size="large"
                value={regTargetExam}
                onChange={setRegTargetExam}
                className="w-full rounded-xl"
                options={CANONICAL_EXAMS.map((exam) => ({
                  value: exam.labelBn,
                  label: exam.labelBn,
                }))}
              />
            </div>

            <Button
              type="primary"
              size="large"
              block
              htmlType="submit"
              loading={submitting}
              className="bg-emerald-600 hover:!bg-emerald-700 h-12 rounded-xl font-bold text-base shadow-md mt-2"
            >
              রেজিস্ট্রেশন করুন
            </Button>
          </form>
        )}

        <p className="text-[11px] text-gray-500 text-center mt-6">
          লগইন বা রেজিস্ট্রেশন করলে আপনি আমাদের{' '}
          <Link href="/terms" className="text-emerald-700 underline hover:text-emerald-900">
            শর্তাবলী
          </Link>{' '}
          ও{' '}
          <Link href="/privacy" className="text-emerald-700 underline hover:text-emerald-900">
            গোপনীয়তা নীতি
          </Link>{' '}
          মেনে নিচ্ছেন।
        </p>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[70vh] items-center justify-center"><Spin size="large" /></div>}>
      <LoginContent />
    </Suspense>
  );
}
