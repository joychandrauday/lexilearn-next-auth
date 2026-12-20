'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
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
} from 'lucide-react';
import type { ReactNode } from 'react';

const NAV = [
  { href: '/admin', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
  { href: '/admin/users', label: 'ইউজার ও লিড', icon: Users },
  { href: '/admin/feedback', label: 'ফিডব্যাক', icon: MessageSquareWarning },
  { href: '/admin/notifications', label: 'নোটিফিকেশন', icon: Bell },
  { href: '/admin/newsletter', label: 'নিউজলেটার', icon: Mail },
  { href: '/admin/circulars', label: 'সার্কুলার', icon: FileText },
  { href: '/admin/date-events', label: 'তারিখ-ইভেন্ট', icon: CalendarDays },
  { href: '/admin/importer', label: 'ইম্পোর্টার', icon: Upload },
  { href: '/admin/words', label: 'শব্দ যোগ', icon: PlusCircle },
  { href: '/admin/prepare', label: 'প্রিপেয়ার', icon: BookOpen },
  { href: '/admin/prepare/editorial', label: 'এডিটরিয়াল', icon: PenLine },
  { href: '/admin/analytics', label: 'অ্যানালিটিক্স', icon: BarChart3 },
  { href: '/admin/settings', label: 'সেটিংস', icon: Settings },
  { href: '/admin/audit', label: 'অডিট লগ', icon: ScrollText },
  { href: '/admin/language', label: 'বাগধারা / জিকে', icon: Languages },
];

export default function AdminShell({
  children,
  adminEmail,
}: {
  children: ReactNode;
  adminEmail: string;
}) {
  const pathname = usePathname();
  const active = NAV.filter(
    (n) => pathname === n.href || pathname.startsWith(n.href + '/')
  ).sort((a, b) => b.href.length - a.href.length)[0]?.href;

  const nav = (
    <nav className="flex gap-1.5 overflow-x-auto lg:flex-col lg:overflow-visible">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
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
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:flex">
        <Link href="/admin" className="mb-8 flex items-center gap-2.5 px-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <ShieldCheck size={20} />
          </span>
          <span className="text-lg font-black tracking-tight text-slate-900">
            OwlPrep Admin
          </span>
        </Link>
        {nav}
        <div className="mt-auto space-y-2 pt-6">
          <p className="m-0 truncate px-3 text-[11px] font-semibold text-slate-400" title={adminEmail}>
            {adminEmail}
          </p>
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100"
          >
            <ArrowLeft size={16} /> সাইটে ফিরুন
          </Link>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <div className="mb-2 flex items-center justify-between">
            <Link href="/admin" className="flex items-center gap-2 font-black text-slate-900">
              <ShieldCheck size={18} className="text-emerald-600" /> OwlPrep Admin
            </Link>
            <Link href="/" className="text-xs font-semibold text-slate-500">
              সাইটে ফিরুন
            </Link>
          </div>
          {nav}
        </header>

        <main className="mx-auto w-full max-w-[1500px] p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
