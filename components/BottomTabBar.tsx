'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  {
    href: '/',
    label: 'Bảng xếp hạng',
    match: (p: string) => p === '/' || p.startsWith('/dia-thu'),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
    ),
  },
  {
    href: '/tran-dau',
    label: 'Trận đấu',
    match: (p: string) => p.startsWith('/tran-dau'),
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
    ),
  },
];

export default function BottomTabBar() {
  const path = usePathname();
  if (path.startsWith('/admin')) return null;
  return (
    <>
      <div className="h-16 shrink-0 md:hidden" aria-hidden />
      <nav className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-2 gap-1 border-t-2 border-ink-900 bg-paper px-2 pt-2 pb-3 md:hidden">
        {TABS.map(t => {
          const active = t.match(path);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`flex flex-col items-center gap-1 rounded-lg border-2 py-2 ${active ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]' : 'border-transparent text-ink-500'}`}
            >
              {t.icon}
              <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider">{t.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
