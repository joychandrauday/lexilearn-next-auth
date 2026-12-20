'use client';

import React, { useState, useCallback } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  HomeOutlined,
  ReadOutlined,
  BookOutlined,
  MenuOutlined,
  CalendarOutlined,
} from '@ant-design/icons';

/**
 * BottomNav shell (performance refactor): the visible bar stays in the
 * initial bundle (plain links/icons only); the antd Drawer ("সকল মেনু")
 * lives in components/navbar/BottomNavDrawer.tsx and loads on first
 * hamburger interaction. Markup/behaviour unchanged after load.
 */
const BottomNavDrawer = dynamic(() => import('./navbar/BottomNavDrawer'), { ssr: false });

const navItems = [
  { label: 'হোম', href: '/', icon: HomeOutlined },
  { label: 'ভোকাবুলারি', href: '/words', icon: ReadOutlined },
  { label: 'প্রস্তুতি', href: '/prepare', icon: BookOutlined },
  { label: 'আজকের দিন', href: '/today', icon: CalendarOutlined },
];

export default function BottomNav() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerReady, setDrawerReady] = useState(false);

  const preloadDrawer = useCallback(() => {
    if (drawerReady) return;
    void import('./navbar/BottomNavDrawer');
    setDrawerReady(true);
  }, [drawerReady]);

  const toggleDrawer = async () => {
    if (!drawerOpen && !drawerReady) {
      preloadDrawer();
      await import('./navbar/BottomNavDrawer').catch(() => {});
    }
    setDrawerOpen((prev) => !prev);
  };

  const closeDrawer = () => setDrawerOpen(false);

  // Completely hide BottomNav on Pomodoro focus mode, Bank AD 60-Day suite
  // and the admin panel (which has its own shell).
  if (
    pathname === '/pomodoro' ||
    pathname?.startsWith('/bank-ad-60') ||
    pathname === '/admin' ||
    pathname?.startsWith('/admin/')
  ) {
    return null;
  }

  return (
    <>
      {/* Bottom Fixed Navigation Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-gray-200/80 px-2 py-1.5 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] font-sans">
        <div className="flex justify-around items-center">
          {navItems.map((item) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(item.href + '/');
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeDrawer}
                className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all ${
                  isActive
                    ? 'text-emerald-700 font-black scale-105'
                    : 'text-slate-600 hover:text-slate-900 font-medium'
                }`}
              >
                <Icon className={`text-lg mb-0.5 ${isActive ? 'text-emerald-600' : ''}`} />
                <span className="text-[10px] tracking-tight">{item.label}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-0.5 transition-all duration-200 ${
                    isActive
                      ? 'bg-emerald-600 scale-100 shadow-[0_0_8px_rgba(5,150,105,0.7)]'
                      : 'bg-transparent scale-0'
                  }`}
                />
              </Link>
            );
          })}

          {/* 5th Action: Hamburger Menu Drawer Trigger */}
          <button
            onClick={toggleDrawer}
            onMouseEnter={preloadDrawer}
            onTouchStart={preloadDrawer}
            className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
              drawerOpen
                ? 'text-emerald-700 font-black scale-105'
                : 'text-slate-600 hover:text-slate-900 font-medium'
            }`}
            aria-label="সকল মেনু দেখুন"
          >
            <MenuOutlined className={`text-lg mb-0.5 ${drawerOpen ? 'text-emerald-600' : ''}`} />
            <span className="text-[10px] tracking-tight">সকল মেনু</span>
            <span
              className={`w-1.5 h-1.5 rounded-full mt-0.5 transition-all duration-200 ${
                drawerOpen
                  ? 'bg-emerald-600 scale-100 shadow-[0_0_8px_rgba(5,150,105,0.7)]'
                  : 'bg-transparent scale-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Comprehensive All-Routes Mobile Drawer (antd chunk loads on first interaction) */}
      {drawerReady && (
        <BottomNavDrawer
          open={drawerOpen}
          onClose={closeDrawer}
          pathname={pathname}
          user={session?.user ?? null}
        />
      )}
    </>
  );
}
