import Link from 'next/link';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getAdminIdentity } from '@/lib/admin/session';
import { getAdminEnvWarnings } from '@/lib/admin/env-status';
import AdminShell from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'অ্যাডমিন প্যানেল',
  description: 'OwlPrep অ্যাডমিন প্যানেল — শুধু অনুমোদিত অ্যাডমিনের জন্য।',
  robots: { index: false, follow: false },
};

/**
 * Server-side admin gate (defence in depth after proxy.ts).
 * Any /admin page reachable here is wrapped by this layout.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const admin = await getAdminIdentity();

  if (!admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBF7EF] px-4 font-sans">
        <div className="w-full max-w-md rounded-3xl border border-[#E7DFD0] bg-white p-8 text-center shadow-sm">
          <h1 className="m-0 text-xl font-black text-slate-900">অ্যাডমিন অনুমতি নেই</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            এই প্যানেল শুধু অ্যাডমিনের জন্য। অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।
          </p>
          <Link
            href="/login?callbackUrl=/admin"
            className="mt-5 inline-block rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#115E59]"
          >
            লগইন করুন
          </Link>
        </div>
      </div>
    );
  }

  return <AdminShell adminEmail={admin.email} envWarnings={getAdminEnvWarnings()}>{children}</AdminShell>;
}
