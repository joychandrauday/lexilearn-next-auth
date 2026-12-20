'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BellOutlined } from '@ant-design/icons';
import { toBnDigits } from '../../lib/bn-digits';

/** In-app bell with unread count. Refreshes on the notifications-updated event. */
export default function NotificationBell() {
  const [unread, setUnread] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch('/api/notifications?limit=1')
        .then((res) => res.json())
        .then((json) => {
          if (!cancelled) setUnread(Number(json?.unreadCount || 0));
        })
        .catch(() => {
          if (!cancelled) setUnread(null);
        });
    };
    load();
    window.addEventListener('notifications-updated', load);
    return () => {
      cancelled = true;
      window.removeEventListener('notifications-updated', load);
    };
  }, []);

  return (
    <Link
      href="/notifications"
      aria-label={unread ? `নোটিফিকেশন, ${unread}টি অপঠিত` : 'নোটিফিকেশন'}
      className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 transition hover:border-emerald-500 hover:text-emerald-700"
    >
      <BellOutlined className="text-base" />
      {unread !== null && unread > 0 && (
        <span className="absolute -right-1.5 -top-1.5 min-w-[18px] rounded-full bg-amber-500 px-1 text-center text-[10px] font-black leading-[18px] text-white">
          {unread > 9 ? '৯+' : toBnDigits(unread)}
        </span>
      )}
    </Link>
  );
}
