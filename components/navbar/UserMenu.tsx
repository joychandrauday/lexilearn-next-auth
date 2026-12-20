'use client';

import Link from 'next/link';
import { signOut } from 'next-auth/react';
import { Avatar, Dropdown, MenuProps } from 'antd';import {
  UserOutlined,
  LogoutOutlined,
  ReadOutlined,
  ThunderboltFilled,
  BookOutlined,
  MessageOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { PROFILE_LINKS } from '../../lib/nav/menu';
import type { ReactNode } from 'react';

/**
 * Logged-in avatar dropdown (antd), code-split out of the Navbar shell and
 * loaded on first hover/focus/touch. Trigger markup is identical to the
 * shell fallback.
 */

export interface SessionUserInfo {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export default function UserMenu({ user, open, onOpenChange }: { user: SessionUserInfo; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const iconFor: Record<string, ReactNode> = {
    notebook: <BookOutlined />,
    mistakes: <ReadOutlined />,
    progress: <ThunderboltFilled />,
    feedback: <MessageOutlined />,
    settings: <SettingOutlined />,
  };

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'user-info',
      label: (
        <div className="py-1 px-1">
          <p className="font-bold text-gray-900 m-0 text-sm">{user?.name || 'শিক্ষার্থী'}</p>
          <p className="text-xs text-gray-500 truncate m-0 font-mono">{user?.email}</p>
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' },
    ...PROFILE_LINKS.map((link) => ({
      key: link.key,
      label: <Link href={link.href}>{link.label}</Link>,
      icon: iconFor[link.key] || <UserOutlined />,
    })),
    { type: 'divider' },
    {
      key: 'logout',
      danger: true,
      icon: <LogoutOutlined />,
      label: 'লগআউট',
      onClick: () => signOut(),
    },
  ];

  return (
    <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" arrow open={open} onOpenChange={onOpenChange} getPopupContainer={(triggerNode) => triggerNode.parentElement ?? document.body}>
      <div className="cursor-pointer p-0.5 rounded-full hover:ring-2 hover:ring-emerald-500 transition">
        {user?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.image}
            alt="ব্যবহারকারীর প্রোফাইল ছবি"
            className="w-8 h-8 rounded-full border border-gray-200"
          />
        ) : (
          <Avatar icon={<UserOutlined />} className="bg-emerald-600" size={32} />
        )}
      </div>
    </Dropdown>
  );
}
