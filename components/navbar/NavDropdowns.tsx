'use client';

import Link from 'next/link';
import { Dropdown, MenuProps } from 'antd';
import {
  BookOutlined,
  DownOutlined,
  ReadOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import { MENU_GROUPS, type MenuGroup } from '../../lib/nav/menu';

/**
 * Desktop nav dropdowns (antd), code-split out of the Navbar shell.
 * Items come from the shared lib/nav/menu config so desktop and mobile agree.
 */

function itemsFor(group: MenuGroup): MenuProps['items'] {
  const items: NonNullable<MenuProps['items']> = [];
  group.sections.forEach((section, idx) => {
    if (idx > 0) items.push({ type: 'divider' });
    items.push({
      type: 'group',
      label: section.title,
      children: section.links.map((link) => ({
        key: link.key,
        label: (
          <Link href={link.href} className="block py-1 text-xs font-semibold text-gray-700">
            {link.label}
          </Link>
        ),
      })),
    });
  });
  return items;
}

interface DropdownProps {
  buttonClassName: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function GroupDropdown({
  group,
  buttonClassName,
  open,
  onOpenChange,
}: DropdownProps & { group: MenuGroup }) {
  const Icon =
    group.key === 'prepare' ? BookOutlined : group.key === 'read' ? ReadOutlined : TrophyOutlined;
  return (
    <Dropdown
      menu={{ items: itemsFor(group) }}
      placement="bottom"
      trigger={['hover', 'click']}
      open={open}
      onOpenChange={onOpenChange}
      getPopupContainer={(triggerNode) => triggerNode.parentElement ?? document.body}
      overlayStyle={{ zIndex: 1100 }}
    >
      <button type="button" className={buttonClassName} aria-haspopup="menu" aria-expanded={Boolean(open)}>
        <Icon />
        <span>{group.label}</span>
        <DownOutlined className="text-[9px] opacity-60" />
      </button>
    </Dropdown>
  );
}

export function PrepDropdown(props: DropdownProps) {
  return <GroupDropdown group={MENU_GROUPS[0]} {...props} />;
}

export function ReadDropdown(props: DropdownProps) {
  return <GroupDropdown group={MENU_GROUPS[1]} {...props} />;
}

export function PracticeDropdown(props: DropdownProps) {
  return <GroupDropdown group={MENU_GROUPS[2]} {...props} />;
}
