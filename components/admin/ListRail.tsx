'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type AddCTA = { href: string; label: string; disabled?: boolean; disabledTitle?: string };

export function ListRail({
  add,
  children,
}: {
  add?: AddCTA;
  children: React.ReactNode;
}) {
  return (
    <aside className="hidden w-80 shrink-0 border-r-2 border-ink-900 bg-paper lg:flex lg:flex-col">
      {add && (
        <div className="border-b border-ink-200 px-3 py-3">
          {add.disabled ? (
            <div
              aria-disabled="true"
              title={add.disabledTitle}
              className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border-2 border-ink-300 bg-ink-100 px-3 py-2.5 font-sans text-[13px] font-extrabold tracking-tight text-ink-500"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
              {add.label}
            </div>
          ) : (
            <Link
              href={add.href}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-ink-900 bg-ink-900 px-3 py-2.5 font-sans text-[13px] font-extrabold tracking-tight text-yellow-500 no-underline shadow-[0_2px_0_var(--color-ink-900)]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
              {add.label}
            </Link>
          )}
        </div>
      )}
      <div className="flex-1 overflow-y-auto px-2 py-2">{children}</div>
    </aside>
  );
}

export function ListRailItem({
  href,
  active: forcedActive,
  children,
}: {
  href: string;
  active?: boolean;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const active = forcedActive ?? path.startsWith(href);
  return (
    <Link
      href={href}
      className={`mb-1.5 block rounded-xl border-2 px-3 py-2.5 no-underline ${
        active
          ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]'
          : 'border-transparent bg-white text-ink-900 hover:border-ink-200'
      }`}
    >
      {children}
    </Link>
  );
}

export function EmptyDetailPane({ children }: { children: React.ReactNode }) {
  return (
    <div className="hidden flex-1 items-center justify-center px-6 py-16 lg:flex">
      <div className="text-center">
        <div className="font-sans text-[12px] font-extrabold uppercase tracking-[0.18em] text-ink-300">
          chưa chọn
        </div>
        <div className="mt-2 font-sans text-[14px] font-bold text-ink-500">
          {children}
        </div>
      </div>
    </div>
  );
}
