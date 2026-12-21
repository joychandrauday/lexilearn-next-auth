'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { signOut } from 'next-auth/react';
import { Drawer, Button, Avatar } from 'antd';
import {
  BookOutlined,
  CalendarOutlined,
  CloseOutlined,
  DownOutlined,
  FileTextOutlined,
  LogoutOutlined,
  MessageOutlined,
  ReadOutlined,
  SettingOutlined,
  ThunderboltFilled,
  ThunderboltOutlined,
  TrophyOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { siteConfig } from '../../lib/config/site';
import { CTA_LINK, DIRECT_LINKS, MENU_GROUPS, PROFILE_LINKS, isHrefActive } from '../../lib/nav/menu';
import { NavIcon } from './nav-icons';
import type { SessionUserInfo } from './UserMenu';

interface Props {
  open: boolean;
  onClose: () => void;
  pathname: string | null;
  user: SessionUserInfo | null;
}

const GROUP_ICONS: Record<string, ReactNode> = {
  prepare: <BookOutlined />,
  read: <ReadOutlined />,
  practice: <TrophyOutlined />,
};

const PROFILE_ICONS: Record<string, ReactNode> = {
  notebook: <BookOutlined />,
  mistakes: <ReadOutlined />,
  progress: <ThunderboltFilled />,
  feedback: <MessageOutlined />,
  settings: <SettingOutlined />,
};

const linkClass = (active: boolean) =>
  `flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
    active ? 'bg-emerald-600 text-white' : 'text-gray-700 hover:bg-gray-100'
  }`;

export default function MobileDrawer({ open, onClose, pathname, user }: Props) {
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  return (
    <Drawer
      title={
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-slate-100 p-0.5">
            <Image src="/iconflat.png" alt="OwlPrep Logo" width={32} height={32} className="h-full w-full object-contain" />
          </div>
          <span className="text-lg font-black text-gray-900">{siteConfig.name}</span>
        </div>
      }
      placement="left"
      onClose={onClose}
      open={open}
      width={310}
      closeIcon={<CloseOutlined className="text-gray-700" />}
    >
      <div className="flex h-full flex-col justify-between pb-4">
        <div className="mt-1 flex-1 space-y-2 overflow-y-auto pr-1">
          {MENU_GROUPS.map((group) => {
            const expanded = openGroup === group.key;
            return (
              <div key={group.key} className="overflow-hidden rounded-2xl border border-[#E7DFD0] bg-[#FFFDF8]">
                <button
                  type="button"
                  onClick={() => setOpenGroup(expanded ? null : group.key)}
                  aria-expanded={expanded}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left"
                >
                  <span className="flex items-center gap-2 text-sm font-black text-[#1A2E2A]">
                    <span className="text-[#0F766E]">{GROUP_ICONS[group.key]}</span>
                    {group.label}
                  </span>
                  <DownOutlined className={`text-[10px] text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                </button>
                {expanded && (
                  <div className="border-t border-[#E7DFD0] px-2 pb-2">
                    {group.sections.map((section) => (
                      <div key={section.title} className="pt-2">
                        <p className="m-0 px-3 pb-1 text-[10px] font-black uppercase tracking-wider text-gray-400">
                          {section.title}
                        </p>
                        {section.links.map((link) => {
                          const active = isHrefActive(pathname, link.href);
                          return (
                            <Link key={link.key} href={link.href} onClick={onClose} className={linkClass(active)}>
                              <span
                                className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                                  active ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                <NavIcon name={link.icon} className="w-3.5 h-3.5" />
                              </span>
                              <span className="truncate">{link.label}</span>
                              {link.badge && (
                                <span
                                  className={`ml-auto rounded-full px-1.5 py-0.5 text-[9px] font-black leading-none ${
                                    active ? 'bg-white/25 text-white' : 'bg-emerald-100 text-emerald-700'
                                  }`}
                                >
                                  {link.badge}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          <div className="grid grid-cols-1 gap-1.5 pt-1">
            {DIRECT_LINKS.map((link) => (
              <Link key={link.key} href={link.href} onClick={onClose} className={linkClass(isHrefActive(pathname, link.href))}>
                {link.key === 'today' ? <CalendarOutlined /> : <FileTextOutlined />}
                {link.label}
              </Link>
            ))}
          </div>

          <Link href={CTA_LINK.href} onClick={onClose} className="mt-1 block">
            <Button type="primary" block icon={<ThunderboltOutlined />} className="h-10 rounded-xl border-none bg-[#0B5A54] text-xs font-black hover:!bg-[#0F766E]">
              {CTA_LINK.label}
            </Button>
          </Link>

          <div className="mt-3 border-t border-gray-100 pt-3">
            {user ? (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 px-2">
                  {user.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.image} alt="ব্যবহারকারীর প্রোফাইল ছবি" className="h-9 w-9 rounded-full" />
                  ) : (
                    <Avatar icon={<UserOutlined />} className="bg-emerald-600" />
                  )}
                  <div className="truncate">
                    <p className="m-0 truncate text-xs font-bold text-gray-900">{user.name}</p>
                    <p className="m-0 truncate font-mono text-[11px] text-gray-500">{user.email}</p>
                  </div>
                </div>
                <p className="m-0 px-3 text-[10px] font-black uppercase tracking-wider text-gray-400">আমার অ্যাকাউন্ট</p>
                {PROFILE_LINKS.map((link) => (
                  <Link key={link.key} href={link.href} onClick={onClose} className={linkClass(isHrefActive(pathname, link.href))}>
                    {PROFILE_ICONS[link.key] || <UserOutlined />}
                    {link.label}
                  </Link>
                ))}
                <Button
                  danger
                  block
                  icon={<LogoutOutlined />}
                  onClick={() => {
                    onClose();
                    signOut();
                  }}
                  className="rounded-xl text-xs font-bold"
                >
                  লগআউট
                </Button>
              </div>
            ) : (
              <Link href="/login" onClick={onClose} className="block">
                <Button type="primary" block icon={<UserOutlined />} className="h-10 rounded-xl border-none bg-emerald-600 text-xs font-bold">
                  লগইন / রেজিস্ট্রেশন
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </Drawer>
  );
}
