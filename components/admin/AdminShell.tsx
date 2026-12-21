'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  LayoutDashboard,
  FileText,
  CalendarDays,
  Upload,
  BookOpen,
  PenLine,
  ArrowLeft,
  ShieldCheck,
  Users,
  MessageSquareWarning,
  Bell,
  Mail,
  BarChart3,
  Settings,
  ScrollText,
  Languages,
  PlusCircle,
  LogOut,
  Inbox,
  Send,
} from 'lucide-react';
import { Fragment, type ReactNode } from 'react';

const NAV = [
  { href: '/admin', label: 'ড্যাশবোর্ড', icon: LayoutDashboard, group: 'ওভারভিউ' },
  { href: '/admin/analytics', label: 'অ্যানালিটিক্স', icon: BarChart3, group: 'ওভারভিউ' },
  { href: '/admin/circulars', label: 'সার্কুলার', icon: FileText, group: 'কনটেন্ট' },
  { href: '/admin/date-events', label: 'তারিখ-ইভেন্ট', icon: CalendarDays, group: 'কনটেন্ট' },
  { href: '/admin/importer', label: 'ইম্পোর্টার', icon: Upload, group: 'কনটেন্ট' },
  { href: '/admin/words', label: 'শব্দ যোগ', icon: PlusCircle, group: 'কনটেন্ট' },
  { href: '/admin/prepare', label: 'প্রিপেয়ার', icon: BookOpen, group: 'কনটেন্ট' },
  { href: '/admin/prepare/editorial', label: 'এডিটরিয়াল', icon: PenLine, group: 'কনটেন্ট' },
  { href: '/admin/language', label: 'বাগধারা / জিকে', icon: Languages, group: 'কনটেন্ট' },
  { href: '/admin/users', label: 'ইউজার ও লিড', icon: Users, group: 'অডিয়েন্স' },
  { href: '/admin/inbox', label: 'ইমেইল ইনবক্স', icon: Inbox, group: 'অডিয়েন্স' },
  { href: '/admin/emails', label: 'ইমেইল সেন্টার', icon: Send, group: 'অডিয়েন্স' },
  { href: '/admin/feedback', label: 'ফিডব্যাক', icon: MessageSquareWarning, group: 'অডিয়েন্স' },
  { href: '/admin/notifications', label: 'নোটিফিকেশন', icon: Bell, group: 'অডিয়েন্স' },
  { href: '/admin/newsletter', label: 'নিউজলেটার', icon: Mail, group: 'অডিয়েন্স' },
  { href: '/admin/settings', label: 'সেটিংস', icon: Settings, group: 'সিস্টেম' },
  { href: '/admin/audit', label: 'অডিট লগ', icon: ScrollText, group: 'সিস্টেম' },
];

export default function AdminShell({
  children,
  adminEmail,
  envWarnings = [],
}: {
  children: ReactNode;
  adminEmail: string;
  envWarnings?: string[];
}) {
  const pathname = usePathname();
  const active = NAV.filter(
    (n) => pathname === n.href || pathname.startsWith(n.href + '/')
  ).sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const logout = () => signOut({ callbackUrl: '/login' });

  const nav = (
    <nav className="flex gap-1.5 overflow-x-auto lg:flex-col lg:overflow-visible">
      {NAV.map(({ href, label, icon: Icon, group }, i) => (
        <Fragment key={href}>
          {(i === 0 || NAV[i - 1].group !== group) && (
            <p className="m-0 hidden px-3.5 pb-1 pt-4 text-[10px] font-black uppercase tracking-wider text-slate-400 lg:block">
              {group}
            </p>
          )}
          <Link
            href={href}
            className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
              active === href
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Icon size={17} />
            {label}
          </Link>
        </Fragment>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col overflow-y-auto border-r border-slate-200 bg-white px-4 py-6 lg:flex">
        <Link href="/admin" className="mb-4 flex items-center gap-2.5 px-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <ShieldCheck size={20} />
          </span>
          <span className="text-lg font-black tracking-tight text-slate-900">
            OwlPrep Admin
          </span>
        </Link>
        {nav}
        <div className="mt-auto space-y-1 pt-6">
          <p className="m-0 truncate px-3.5 text-[11px] font-semibold text-slate-400" title={adminEmail}>
            {adminEmail}
          </p>
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100"
          >
            <ArrowLeft size={16} /> সাইটে ফিরুন
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-red-500 hover:bg-red-50"
          >
            <LogOut size={16} /> লগআউট
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <div className="mb-2 flex items-center justify-between">
            <Link href="/admin" className="flex items-center gap-2 font-black text-slate-900">
              <ShieldCheck size={18} className="text-emerald-600" /> OwlPrep Admin
            </Link>
            <div className="flex items-center gap-3">
              <Link href="/" className="text-xs font-semibold text-slate-500">
                সাইটে ফিরুন
              </Link>
              <button type="button" onClick={logout} className="text-xs font-semibold text-red-500">
                লগআউট
              </button>
            </div>
          </div>
          {nav}
        </header>

        <main className="mx-auto w-full max-w-[1500px] p-4 md:p-6 lg:p-8">
          {envWarnings.length > 0 && (
            <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
              পরিবেশ ভেরিয়েবল প্রয়োজন: {envWarnings.join(', ')}। মান সেট করা হলে সার্ভার রিস্টার্ট করুন —{' '}
              <Link href="/admin/settings" className="underline">সেটিংস দেখুন</Link>।
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
