'use client';

import Link from 'next/link';
import { signOut } from 'next-auth/react';
import { Avatar, Dropdown, MenuProps } from 'antd';
import {
  UserOutlined,
  LogoutOutlined,
  ReadOutlined,
  ThunderboltFilled,
  PlusOutlined,
  HomeOutlined,
  BookOutlined,
} from '@ant-design/icons';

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
    {
      key: 'profile',
      label: <Link href="/profile">আমার প্রোফাইল (My Profile)</Link>,
      icon: <UserOutlined />,
    },
    {
      key: 'dashboard',
      label: <Link href="/dashboard">স্টুডেন্ট ড্যাশবোর্ড (Dashboard)</Link>,
      icon: <HomeOutlined />,
    },
    {
      key: 'my-words',
      label: <Link href="/my-words">আমার সংরক্ষিত শব্দ</Link>,
      icon: <BookOutlined />,
    },
    {
      key: 'mistakes',
      label: <Link href="/mistakes">ভুলের খাতা (Mistake Vault)</Link>,
      icon: <ReadOutlined />,
    },
    {
      key: 'panic-sheet',
      label: <Link href="/panic-sheet">পরীক্ষার রিভিশন শিট</Link>,
      icon: <ThunderboltFilled />,
    },
    {
      key: 'add-word',
      label: <Link href="/add">নতুন শব্দ যোগ করুন</Link>,
      icon: <PlusOutlined />,
    },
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
