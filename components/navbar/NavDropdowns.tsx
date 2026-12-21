'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, BookOpen, ChevronDown, Compass, Sparkles, Trophy } from 'lucide-react';
import { MENU_GROUPS, isHrefActive, type MenuGroup } from '../../lib/nav/menu';
import { NavIcon } from './nav-icons';

interface DropdownProps {
  buttonClassName: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const GROUP_META: Record<
  MenuGroup['key'],
  {
    icon: typeof BookOpen;
    accentBg: string;
    accentText: string;
    cardGradient: string;
  }
> = {
  prepare: {
    icon: Compass,
    accentBg: 'bg-emerald-50 group-hover/item:bg-emerald-600 group-hover/item:text-white text-emerald-700',
    accentText: 'text-emerald-700',
    cardGradient: 'from-emerald-50 via-teal-50/70 to-amber-50/40 border-emerald-200/70',
  },
  read: {
    icon: BookOpen,
    accentBg: 'bg-teal-50 group-hover/item:bg-teal-600 group-hover/item:text-white text-teal-700',
    accentText: 'text-teal-700',
    cardGradient: 'from-teal-50 via-emerald-50/70 to-sky-50/40 border-teal-200/70',
  },
  practice: {
    icon: Trophy,
    accentBg: 'bg-amber-50 group-hover/item:bg-amber-600 group-hover/item:text-white text-amber-700',
    accentText: 'text-amber-700',
    cardGradient: 'from-amber-50/80 via-emerald-50/60 to-teal-50/40 border-amber-200/70',
  },
};

function GroupDropdown({
  group,
  buttonClassName,
  open = false,
  onOpenChange,
}: DropdownProps & { group: MenuGroup }) {
  const pathname = usePathname();
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const meta = GROUP_META[group.key];
  const TriggerIcon = meta.icon;

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => {
      onOpenChange?.(false);
    }, 120);
  };

  useEffect(() => {
    return () => cancelClose();
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange?.(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onOpenChange?.(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open, onOpenChange]);

  const closeNow = () => {
    cancelClose();
    onOpenChange?.(false);
  };

  return (
    <div
      ref={containerRef}
      className="static"
      onMouseEnter={() => {
        cancelClose();
        onOpenChange?.(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <button
        type="button"
        className={buttonClassName}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          cancelClose();
          onOpenChange?.(!open);
        }}
      >
        <TriggerIcon className="w-3.5 h-3.5" strokeWidth={2.2} />
        <span>{group.label}</span>
        <ChevronDown
          className={`w-3 h-3 opacity-65 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          strokeWidth={2.4}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={group.label}
          className="absolute left-1/2 top-full z-[1100] w-[min(94vw,880px)] -translate-x-1/2 pt-2"
        >
          <div className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white/98 shadow-2xl shadow-slate-900/10 backdrop-blur-xl">
            {/* Compact header strip */}
            <div className="flex items-center justify-between border-b border-gray-100 bg-slate-50/70 px-5 py-2.5">
              <div className="flex items-center gap-2">
                <span className={`inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white shadow-xs ${meta.accentText}`}>
                  <TriggerIcon className="w-3.5 h-3.5" strokeWidth={2.2} />
                </span>
                <span className="text-xs font-black text-gray-900">{group.label}</span>
                {group.tagline && (
                  <span className="hidden sm:inline text-[11px] font-medium text-gray-500">
                    — {group.tagline}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-bold text-gray-400">
                {group.sections.reduce((acc, s) => acc + s.links.length, 0)}টি টুল
              </span>
            </div>

            {/* Multi-column body */}
            <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-12">
              {/* Left 8 cols: Sections in compact 2-column subgrids */}
              <div className="space-y-3.5 lg:col-span-8">
                {group.sections.map((section) => (
                  <div key={section.title}>
                    <p className="m-0 mb-1.5 px-2 text-[10px] font-black uppercase tracking-wider text-gray-400">
                      {section.title}
                    </p>
                    <div className="grid grid-cols-2 gap-1">
                      {section.links.map((link) => {
                        const active = isHrefActive(pathname, link.href);
                        return (
                          <Link
                            key={link.key}
                            href={link.href}
                            onClick={closeNow}
                            className={`group/item flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-all ${
                              active
                                ? 'bg-emerald-50/90 ring-1 ring-emerald-200'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                                active ? 'bg-emerald-600 text-white' : meta.accentBg
                              }`}
                            >
                              <NavIcon name={link.icon} className="w-4 h-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-1.5">
                                <span
                                  className={`truncate text-xs font-bold ${
                                    active ? 'text-emerald-800' : 'text-gray-800 group-hover/item:text-emerald-700'
                                  }`}
                                >
                                  {link.label}
                                </span>
                                {link.badge && (
                                  <span className="shrink-0 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-black leading-none text-emerald-700">
                                    {link.badge}
                                  </span>
                                )}
                              </span>
                              {link.description && (
                                <span className="mt-0.5 block truncate text-[11px] font-medium text-gray-500">
                                  {link.description}
                                </span>
                              )}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Right 4 cols: Featured spotlight card */}
              {group.featured && (
                <div className="lg:col-span-4 flex flex-col justify-between">
                  <div className={`flex h-full flex-col justify-between rounded-xl border bg-gradient-to-br p-4 ${meta.cardGradient}`}>
                    <div>
                      <div className="mb-2.5 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-black text-emerald-700 shadow-xs">
                          <Sparkles className="w-3 h-3" />
                          {group.featured.badge || 'সেরা পছন্দ'}
                        </span>
                      </div>
                      <h4 className="m-0 text-sm font-black text-gray-900 leading-snug">
                        {group.featured.title}
                      </h4>
                      <p className="mt-1.5 mb-0 text-xs font-medium leading-relaxed text-gray-600">
                        {group.featured.subtitle}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2">
                      <Link
                        href={group.featured.href}
                        onClick={closeNow}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B5A54] px-3.5 py-2 text-xs font-black text-[#FFF9EE] shadow-xs transition-colors hover:bg-[#0F766E]"
                      >
                        <span>{group.featured.cta}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                      <div className="flex items-center justify-between px-1 pt-1 text-[11px] font-bold text-gray-600">
                        <Link href="/daily-10" onClick={closeNow} className="hover:text-emerald-700">
                          Daily 10 →
                        </Link>
                        <Link href="/today" onClick={closeNow} className="hover:text-emerald-700">
                          আজকের পড়া →
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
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
