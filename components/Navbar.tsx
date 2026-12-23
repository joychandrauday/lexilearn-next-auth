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
  UserOutlined,
} from '@ant-design/icons';
import { ChevronDown } from 'lucide-react';
import { siteConfig } from '../lib/config/site';
import NavbarTicker from './NavbarTicker';
import { isGroupActive, isHrefActive, MENU_GROUPS } from '../lib/nav/menu';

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
const ReadDropdown = dynamic(() => import('./navbar/NavDropdowns').then((m) => m.ReadDropdown), { ssr: false });
const PracticeDropdown = dynamic(() => import('./navbar/NavDropdowns').then((m) => m.PracticeDropdown), { ssr: false });
const UserMenu = dynamic(() => import('./navbar/UserMenu'), { ssr: false });
const MobileDrawer = dynamic(() => import('./navbar/MobileDrawer'), { ssr: false });
const NotificationBell = dynamic(() => import('./notifications/NotificationBell'), { ssr: false });

export default function Navbar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [streak, setStreak] = useState<number | null>(null);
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
  const isPrepActive = isGroupActive(pathname, MENU_GROUPS[0]);
  const isReadActive = isGroupActive(pathname, MENU_GROUPS[1]);
  const isPracticeActive = isGroupActive(pathname, MENU_GROUPS[2]);
  const isTodayActive = isHrefActive(pathname, '/today');
  const isCircularsActive = isHrefActive(pathname, '/circulars');

  const dropdownBtnClass = (active: boolean) =>
    `px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-1 cursor-pointer border-none bg-transparent ${
      active
        ? 'bg-emerald-50 text-[#0B5A54]'
        : 'text-stone-700 hover:text-[#0B5A54] hover:bg-stone-100/70'
    }`;

  const navLinkClass = (active: boolean) =>
    `px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center no-underline ${
      active
        ? 'bg-emerald-50 text-[#0B5A54]'
        : 'text-stone-700 hover:text-[#0B5A54] hover:bg-stone-100/70'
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
      {/* Slim non-sticky circular announcement bar */}
      {!pathname?.startsWith('/circulars') && <NavbarTicker isTransparent={false} />}

      {/* Standard Sticky Navbar */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-stone-200/80">
        <div className="relative flex max-w-7xl mx-auto px-4 sm:px-6 h-16 items-center justify-between gap-4">
          {/* Left: Mobile hamburger & Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="মেনু খুলুন"
              onClick={toggleDrawer}
              onMouseEnter={preloadDrawer}
              onTouchStart={preloadDrawer}
              className="md:hidden inline-flex items-center justify-center h-9 w-9 bg-transparent border border-stone-200 text-stone-700 hover:bg-stone-100 rounded-lg cursor-pointer select-none transition-colors"
            >
              <MenuOutlined className="text-base" />
            </button>

            <Link href="/" className="flex items-center gap-2.5 group no-underline">
              <div className="w-9 h-9 relative flex items-center justify-center rounded-xl overflow-hidden bg-stone-50 border border-stone-200/80 p-1">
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
                <span className="font-black text-lg tracking-tight leading-none text-stone-900 group-hover:text-[#0B5A54] transition-colors">
                  Owl<span className="text-[#0B5A54]">Prep</span>
                </span>
                <span className="text-[10px] font-semibold tracking-wide mt-0.5 text-stone-500">
                  by {siteConfig.parentBrand}
                </span>
              </div>
            </Link>
          </div>

          {/* Center: 5 clean primary items */}
          <nav aria-label="প্রধান নেভিগেশন" className="hidden md:flex items-center gap-1">
            {menusReady ? (
              <PrepDropdown buttonClassName={dropdownBtnClass(isPrepActive)} open={openMenu === 'prep'} onOpenChange={(o) => setOpenMenu(o ? 'prep' : null)} />
            ) : (
              <button type="button" className={dropdownBtnClass(isPrepActive)} {...intent('prep')}>
                <span>প্রস্তুতি</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" strokeWidth={2.2} />
              </button>
            )}

            {menusReady ? (
              <ReadDropdown buttonClassName={dropdownBtnClass(isReadActive)} open={openMenu === 'read'} onOpenChange={(o) => setOpenMenu(o ? 'read' : null)} />
            ) : (
              <button type="button" className={dropdownBtnClass(isReadActive)} {...intent('read')}>
                <span>পড়া</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" strokeWidth={2.2} />
              </button>
            )}

            {menusReady ? (
              <PracticeDropdown buttonClassName={dropdownBtnClass(isPracticeActive)} open={openMenu === 'practice'} onOpenChange={(o) => setOpenMenu(o ? 'practice' : null)} />
            ) : (
              <button type="button" className={dropdownBtnClass(isPracticeActive)} {...intent('practice')}>
                <span>অনুশীলন</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" strokeWidth={2.2} />
              </button>
            )}

            <Link href="/today" className={navLinkClass(isTodayActive)}>
              <span>আজকের পড়া</span>
            </Link>

            <Link href="/circulars" className={navLinkClass(isCircularsActive)}>
              <span>সার্কুলার</span>
            </Link>
          </nav>

          {/* Right: CTA + streak + profile */}
          <div className="flex items-center gap-2.5">
            <Link href="/daily-10" className="hidden lg:inline-flex no-underline">
              <button
                type="button"
                className="inline-flex h-9 items-center rounded-lg px-4 text-xs font-bold bg-[#0B5A54] text-white hover:bg-[#0F766E] transition-colors cursor-pointer border-0"
              >
                Daily 10
              </button>
            </Link>

            {/* Notifications bell (logged-in only) */}
            {session?.user && <NotificationBell />}

            {/* Daily Streak Badge */}
            {streak !== null && streak > 0 && (
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border bg-amber-50 text-amber-800 border-amber-200">
                <FireOutlined className="text-amber-500 text-xs" />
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
              <Link href="/login" className="no-underline">
                <button
                  type="button"
                  className="inline-flex items-center justify-center px-4 h-9 border border-stone-300 bg-white hover:border-[#0B5A54] hover:text-[#0B5A54] text-stone-700 text-xs font-bold rounded-lg cursor-pointer select-none transition-colors"
                >
                  লগইন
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
