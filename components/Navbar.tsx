'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
// NOTE: shell buttons are native <button>s replicating antd Button's base
// styles with utilities (the previous classNames already overrode sizing/
// colors). This keeps antd's Button/rc code out of the initial bundle;
// dropdown/drawer chunks stay interaction-loaded as before.
import {
  MenuOutlined,
  FireOutlined,
  ThunderboltOutlined,
  BookOutlined,
  PlusOutlined,
  UserOutlined,
  HomeOutlined,
  TrophyOutlined,
  DownOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import { siteConfig } from '../lib/config/site';
import NavbarTicker from './NavbarTicker';

/**
 * Navbar shell (performance refactor): the antd-heavy parts — desktop
 * Dropdown menus, the logged-in avatar menu and the mobile Drawer — live
 * in components/navbar/* and are code-split. They load on first
 * hover/focus/touch of their triggers (controlled open state carries the
 * recorded intent across the swap), so the initial bundle no longer pays
 * for antd Dropdown/Drawer/Menu. Trigger markup, classes and behaviour
 * after load are unchanged.
 */
const PrepDropdown = dynamic(() => import('./navbar/NavDropdowns').then((m) => m.PrepDropdown), { ssr: false });
const PracticeDropdown = dynamic(() => import('./navbar/NavDropdowns').then((m) => m.PracticeDropdown), { ssr: false });
const ResourceDropdown = dynamic(() => import('./navbar/NavDropdowns').then((m) => m.ResourceDropdown), { ssr: false });
const UserMenu = dynamic(() => import('./navbar/UserMenu'), { ssr: false });
const MobileDrawer = dynamic(() => import('./navbar/MobileDrawer'), { ssr: false });
const NotificationBell = dynamic(() => import('./notifications/NotificationBell'), { ssr: false });

export default function Navbar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [streak, setStreak] = useState<number | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [menusReady, setMenusReady] = useState(false);
  const [drawerReady, setDrawerReady] = useState(false);
  // Controlled open state: hover/focus intent recorded on the fallback
  // trigger opens the menu as soon as the lazy chunk mounts (a plain
  // hover-triggered Dropdown would miss the already-hovering pointer).
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [userOpen, setUserOpen] = useState(false);

  useEffect(() => {
    setOpenMenu(null);
    setUserOpen(false);
  }, [pathname]);

  const isLanding = pathname === '/';

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Landing hero is now light-themed: a transparent header would wash out
  // its white text, so the header stays solid (white/95 blur) everywhere.
  const isTransparent = false && isLanding && !isScrolled;

  const preloadMenus = useCallback(() => {
    if (menusReady) return;
    void import('./navbar/NavDropdowns');
    void import('./navbar/UserMenu');
    setMenusReady(true);
  }, [menusReady]);

  // NOTE: no idle preload here — interaction triggers (hover/focus/touch)
  // load the menu chunks. An idle preload evaluated the antd menu chunk
  // during page load, inflating blocking time (measured).

  const preloadDrawer = useCallback(() => {
    if (drawerReady) return;
    void import('./navbar/MobileDrawer');
    setDrawerReady(true);
  }, [drawerReady]);

  const toggleDrawer = async () => {
    if (!visible && !drawerReady) {
      preloadDrawer();
      // let the chunk arrive, then open on this same interaction
      await import('./navbar/MobileDrawer').catch(() => {});
    }
    setVisible((v) => !v);
  };

  // Fetch streak if user is logged in
  useEffect(() => {
    const fetchStreak = () => {
      if (session?.user?.email) {
        fetch(`/api/user/progress?user=${encodeURIComponent(session.user.email)}`)
          .then((res) => res.json())
          .then((data) => {
            if (data?.progress?.streak) {
              setStreak(data.progress.streak);
            }
          })
          .catch(() => {});
      }
    };

    fetchStreak();

    window.addEventListener('study-progress-updated', fetchStreak);
    return () => window.removeEventListener('study-progress-updated', fetchStreak);
  }, [session]);

  // Completely hide Navbar on Pomodoro focus mode, Bank AD 60-Day suite and
  // the admin panel (which has its own shell).
  if (
    pathname === '/pomodoro' ||
    pathname?.startsWith('/bank-ad-60') ||
    pathname === '/admin' ||
    pathname?.startsWith('/admin/')
  ) {
    return null;
  }

  // Active state detectors for desktop navbar
  const isDashboardActive = pathname === '/dashboard' || pathname.startsWith('/dashboard/');
  const isCapsuleActive = pathname === '/daily-capsule' || pathname.startsWith('/daily-capsule/');
  const isPrepActive = ['/bank-ad-60', '/focus-writing', '/math', '/translation', '/high-frequency-333', '/words', '/bangla'].some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );
  const isPracticeActive = ['/battle', '/quiz', '/flashcards', '/cloze', '/spelling', '/question-bank'].some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );
  const isResourcesActive = ['/pomodoro', '/planner', '/notebook', '/news-archive', '/feed', '/mistakes', '/panic-sheet', '/about'].some(
    (p) => pathname === p || pathname.startsWith(p + '/')
  );

  const dropdownBtnClass = (active: boolean) =>
    `px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border-none bg-transparent ${
      active
        ? isTransparent
          ? 'bg-white/20 text-white font-black shadow-xs'
          : 'bg-emerald-50 text-emerald-700 font-black shadow-xs'
        : isTransparent
        ? 'text-white/90 hover:text-white hover:bg-white/10'
        : 'text-gray-600 hover:text-emerald-700 hover:bg-gray-50'
    }`;

  const navLinkClass = (active: boolean) =>
    `px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
      active
        ? isTransparent
          ? 'bg-white/20 text-white font-black shadow-xs'
          : 'bg-emerald-50 text-emerald-700 font-black shadow-xs'
        : isTransparent
        ? 'text-white/90 hover:text-white hover:bg-white/10'
        : 'text-gray-600 hover:text-emerald-700 hover:bg-gray-50'
    }`;

  const intent = (id: string) => ({
    onMouseEnter: () => {
      preloadMenus();
      setOpenMenu(id);
    },
    onFocus: () => {
      preloadMenus();
      setOpenMenu(id);
    },
    onTouchStart: () => {
      preloadMenus();
      setOpenMenu(id);
    },
    onMouseLeave: () => setOpenMenu((cur) => (cur === id ? null : cur)),
  });

  const userIntent = {
    onMouseEnter: () => {
      preloadMenus();
      setUserOpen(true);
    },
    onFocus: () => {
      preloadMenus();
      setUserOpen(true);
    },
    onTouchStart: () => {
      preloadMenus();
      setUserOpen(true);
    },
    onMouseLeave: () => setUserOpen(false),
  };

  return (
    <>
      {/* Top Navbar */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          isTransparent
            ? 'bg-transparent border-transparent shadow-none'
            : 'bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-xs'
        }`}
      >
        {/* Top Transparent Exam News Ticker (hidden on the plain circulars page) */}
        {!pathname?.startsWith('/circulars') && <NavbarTicker isTransparent={isTransparent} />}

        {/* Desktop Navbar Row */}
        <div className="flex max-w-7xl mx-auto px-4 h-16 items-center justify-between">
          {/* Left: Mobile hamburger & Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="মেনু খুলুন"
              onClick={toggleDrawer}
              onMouseEnter={preloadDrawer}
              onTouchStart={preloadDrawer}
              className={`md:hidden inline-flex items-center justify-center h-8 px-[15px] py-1 bg-transparent border border-solid border-transparent text-sm rounded-xl cursor-pointer select-none transition-all duration-200 ${
                isTransparent ? 'text-white hover:bg-white/10' : 'text-gray-700 hover:bg-black/[0.06]'
              }`}
            >
              <MenuOutlined className="text-lg transition-colors" />
            </button>

            <Link href="/" className="flex items-center gap-2.5 group">
              <div className="w-9 h-9 relative flex items-center justify-center rounded-xl overflow-hidden shadow-sm group-hover:scale-105 transition-transform bg-white/10 backdrop-blur-xs p-1">
                <Image
                  src="/iconflat.png"
                  alt="OwlPrep Logo"
                  width={36}
                  height={36}
                  className="object-contain w-full h-full"
                  priority
                />
              </div>
              <div className="flex flex-col">
                <span
                  className={`font-black text-lg tracking-tight leading-none transition-colors ${
                    isTransparent
                      ? 'text-white group-hover:text-emerald-300'
                      : 'text-gray-900 group-hover:text-emerald-700'
                  }`}
                >
                  Owl<span className="text-emerald-700">Prep</span>
                </span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider mt-0.5 transition-colors ${
                    isTransparent ? 'text-emerald-200/80' : 'text-gray-600'
                  }`}
                >
                  by {siteConfig.parentBrand}
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Desktop Navigation Links (Clean & Spacious) */}
          <div className="hidden md:flex items-center gap-1 lg:gap-2">
            {/* Dashboard */}
            <Link href="/dashboard" className={navLinkClass(isDashboardActive)}>
              <HomeOutlined />
              <span>ড্যাশবোর্ড</span>
            </Link>

            {/* Preparation Modules Dropdown */}
            {menusReady ? (
              <PrepDropdown buttonClassName={dropdownBtnClass(isPrepActive)} open={openMenu === 'prep'} onOpenChange={(o) => setOpenMenu(o ? 'prep' : null)} />
            ) : (
              <button type="button" className={dropdownBtnClass(isPrepActive)} {...intent('prep')}>
                <BookOutlined />
                <span>প্রস্তুতি</span>
                <DownOutlined className="text-[9px] opacity-60" />
              </button>
            )}

            {/* Daily Capsule */}
            <Link href="/daily-capsule" className={navLinkClass(isCapsuleActive)}>
              <ThunderboltOutlined className={isTransparent ? 'text-amber-300' : 'text-amber-500'} />
              <span>দৈনিক ক্যাপসুল</span>
            </Link>

            {/* Practice & Tests Dropdown */}
            {menusReady ? (
              <PracticeDropdown buttonClassName={dropdownBtnClass(isPracticeActive)} open={openMenu === 'practice'} onOpenChange={(o) => setOpenMenu(o ? 'practice' : null)} />
            ) : (
              <button type="button" className={dropdownBtnClass(isPracticeActive)} {...intent('practice')}>
                <TrophyOutlined />
                <span>অনুশীলন</span>
                <DownOutlined className="text-[9px] opacity-60" />
              </button>
            )}

            {/* Tools & Resources Dropdown */}
            {menusReady ? (
              <ResourceDropdown buttonClassName={dropdownBtnClass(isResourcesActive)} open={openMenu === 'resources'} onOpenChange={(o) => setOpenMenu(o ? 'resources' : null)} />
            ) : (
              <button type="button" className={dropdownBtnClass(isResourcesActive)} {...intent('resources')}>
                <AppstoreOutlined />
                <span>রিসোর্স</span>
                <DownOutlined className="text-[9px] opacity-60" />
              </button>
            )}
          </div>

          {/* Right: Quick Add + Streak + Profile */}
          <div className="flex items-center gap-2">
            {/* Quick Add Word Button (visible on lg+, hidden where the page has its own add CTA) */}
            {pathname !== '/bangla/shobdo' && (
              <Link href="/add" className="hidden lg:inline-block">
              <button
                type="button"
                className={`inline-flex items-center justify-center gap-2 px-[15px] py-1 h-9 border border-solid border-transparent text-white text-sm leading-[1.5714] cursor-pointer select-none transition-all duration-200 ${
                  isTransparent
                    ? 'bg-emerald-500/90 hover:!bg-emerald-400 border-0'
                    : 'bg-emerald-700 hover:!bg-emerald-800'
                } rounded-xl font-bold shadow-xs text-xs`}
              >
                <PlusOutlined />
                শব্দ যোগ
              </button>
            </Link>
            )}

            {/* Notifications bell (logged-in only) */}
            {session?.user && <NotificationBell />}

            {/* Daily Streak Badge */}
            {streak !== null && streak > 0 && (
              <div
                className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black border shadow-xs ${
                  isTransparent
                    ? 'bg-white/10 text-amber-300 border-white/20'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                <FireOutlined className="text-amber-400 text-xs animate-pulse" />
                <span>{streak} দিন</span>
              </div>
            )}

            {/* Auth Dropdown or Login Button */}
            {session?.user ? (
              menusReady ? (
                <UserMenu user={session.user} open={userOpen} onOpenChange={setUserOpen} />
              ) : (
                <div className="cursor-pointer p-0.5 rounded-full hover:ring-2 hover:ring-emerald-500 transition" {...userIntent}>
                  {session.user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={session.user.image}
                      alt="ব্যবহারকারীর প্রোফাইল ছবি"
                      className="w-8 h-8 rounded-full border border-gray-200"
                    />
                  ) : (
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-emerald-600 text-white text-sm">
                      <UserOutlined />
                    </span>
                  )}
                </div>
              )
            ) : (
              <Link href="/login">
                <button
                  type="button"
                  className={`inline-flex items-center justify-center gap-2 px-[15px] py-1 h-9 border border-solid text-sm leading-[1.5714] cursor-pointer select-none transition-all duration-200 rounded-xl font-bold text-xs ${
                    isTransparent
                      ? 'bg-white/15 text-white hover:!bg-white/25 border-white/30 hover:!text-white'
                      : 'bg-white border-gray-300 hover:!border-emerald-500 hover:!text-emerald-600 hover:bg-black/[0.02] text-gray-700'
                  }`}
                >
                  <UserOutlined />
                  লগইন / রেজিস্ট্রেশন
                </button>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Sidebar Drawer for Mobile (antd chunk loads on first hamburger interaction) */}
      {drawerReady && (
        <MobileDrawer
          open={visible}
          onClose={() => setVisible(false)}
          pathname={pathname}
          user={session?.user ?? null}
        />
      )}
    </>
  );
}
