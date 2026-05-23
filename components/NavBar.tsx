'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';

type Props = {
  season: string;
  nextGame?: string | null;
};

export default function NavBar({ season, nextGame }: Props) {
  const path = usePathname();

  const tabs = [
    { href: '/',        label: 'Bảng xếp hạng' },
    { href: '/tran-dau', label: 'Trận đấu' },
    { href: '/faq',      label: 'Gì Vậy?' },
  ];

  return (
    <header className="sticky top-0 z-10 flex h-[68px] items-center gap-6 border-b border-ink-200 bg-paper px-4 md:px-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-green-500 shadow-[0_2px_0_var(--color-ink-900)]">
          <Image src="/assets/turtle-logo.svg" width={28} height={28} alt="HUC" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="font-display text-lg font-black italic tracking-tight text-ink-900">
            HUC<span className="text-green-500">.</span>5v5
          </span>
          <span className="mt-0.5 font-sans text-[9px] font-bold uppercase tracking-widest text-ink-500">
            KING & QUEEN · {season}
          </span>
        </div>
      </div>

      <nav className="ml-6 hidden gap-1 md:flex">
        {tabs.map(t => {
          const active = t.href === '/' ? path === '/' : path.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`inline-block rounded-full border-2 px-3.5 py-2 font-sans text-[13px] font-bold tracking-tight no-underline ${active ? 'border-ink-900 bg-white text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]' : 'border-transparent text-ink-500'}`}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>

      {nextGame && (
        <div className="ml-auto hidden items-center gap-2.5 md:flex">
          <span className="font-sans text-xs font-bold text-ink-500">
            Trận tới: <strong className="text-ink-900">{nextGame}</strong>
          </span>
        </div>
      )}
    </header>
  );
}
