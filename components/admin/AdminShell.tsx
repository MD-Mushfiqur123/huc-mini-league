'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';

const TABS = [
  { href: '/admin/mua-giai',  label: 'Mùa giải', match: (p: string) => p.startsWith('/admin/mua-giai'),  icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg> },
  { href: '/admin/dia-thu',   label: 'Đĩa thủ',  match: (p: string) => p.startsWith('/admin/dia-thu'),   icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
  { href: '/admin/lich-tran', label: 'Lịch',     match: (p: string) => p.startsWith('/admin/lich-tran'), icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> },
  { href: '/admin/ghi-tran',  label: 'Ghi trận', match: (p: string) => p.startsWith('/admin/ghi-tran') || p.startsWith('/admin/tran-dau'), icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg> },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const isLogin = path === '/admin/login';
  const isTracker = /^\/admin\/tran-dau\/[^/]+\/track$/.test(path);

  if (isLogin) return <>{children}</>;

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      {!isTracker && <AdminTopBar path={path} />}
      <div className="mx-auto w-full max-w-screen-xl flex-1 pb-20 lg:pb-0">
        {children}
      </div>
      <AdminBottomNav path={path} />
    </div>
  );
}

function AdminTopBar({ path }: { path: string }) {
  return (
    <div className="sticky top-0 z-10 border-b-2 border-ink-900 bg-paper">
      <div className="mx-auto flex w-full max-w-screen-xl items-center gap-3 px-4 pt-4 pb-3 lg:px-6">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink-900 bg-green-500 shadow-[0_2px_0_var(--color-ink-900)]">
          <Image src="/assets/turtle-logo.svg" width={30} height={30} alt="HUC" />
        </div>
        <div className="flex min-w-0 flex-col leading-none">
          <span className="font-display text-[17px] font-black italic tracking-tight text-ink-900">
            HUC<span className="text-green-500">.</span>5v5
          </span>
          <span className="mt-0.5 font-sans text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-500">
            ADMIN · PORTAL
          </span>
        </div>

        <nav className="ml-6 hidden items-center gap-2 lg:flex">
          {TABS.map(t => {
            const active = t.match(path);
            return (
              <Link
                key={t.href}
                href={t.href}
                className={`flex items-center gap-2 rounded-lg border-2 px-3 py-1.5 no-underline ${
                  active
                    ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]'
                    : 'border-transparent text-ink-500 hover:text-ink-900'
                }`}
              >
                {t.icon}
                <span className="font-sans text-[12px] font-extrabold uppercase tracking-tight">
                  {t.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

function AdminBottomNav({ path }: { path: string }) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 grid grid-cols-4 gap-1 border-t-2 border-ink-900 bg-paper px-2 pt-2.5 pb-5 lg:hidden">
      {TABS.map(t => {
        const active = t.match(path);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`flex flex-col items-center gap-1 rounded-lg border-2 py-1.5 no-underline ${
              active
                ? 'border-ink-900 bg-green-500 text-white shadow-[0_2px_0_var(--color-ink-900)]'
                : 'border-transparent text-ink-500'
            }`}
          >
            {t.icon}
            <span
              className={`font-sans text-[10px] font-extrabold uppercase tracking-tight ${
                active ? 'text-white' : 'text-ink-500'
              }`}
            >
              {t.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

export function AdminButton({ variant = 'primary', children, onClick, icon, fullWidth, size = 'md', type = 'button', disabled }: {
  variant?: 'primary' | 'secondary' | 'ghost' | 'ink' | 'danger';
  children: React.ReactNode;
  onClick?: () => void;
  icon?: React.ReactNode;
  fullWidth?: boolean;
  size?: 'sm' | 'md' | 'lg';
  type?: 'button' | 'submit';
  disabled?: boolean;
}) {
  const variantCls = {
    primary:   'bg-green-500 text-white border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]',
    secondary: 'bg-white text-ink-900 border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]',
    danger:    'bg-red-500 text-white border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]',
    ink:       'bg-ink-900 text-white border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]',
    ghost:     'bg-transparent text-ink-900 border-2 border-transparent',
  }[variant];
  const sizeCls = size === 'lg' ? 'px-5 py-3.5 text-[15px]' : size === 'sm' ? 'px-3.5 py-2 text-xs' : 'px-4 py-3 text-sm';
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl text-center font-sans font-extrabold tracking-tight disabled:opacity-50 ${sizeCls} ${variantCls} ${fullWidth ? 'w-full' : ''}`}
    >
      {icon}{children}
    </button>
  );
}

export function AdminField({ label, hint, value, placeholder, type = 'text', suffix, multiline, name, defaultValue }: {
  label: string; hint?: string; value?: string; placeholder?: string;
  type?: string; suffix?: string; multiline?: boolean; name?: string; defaultValue?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">{label}</label>
      <div className={`flex items-center rounded-xl border-2 border-ink-900 bg-white px-3.5 shadow-[0_2px_0_var(--color-ink-900)] ${multiline ? 'min-h-[80px]' : 'min-h-[50px]'}`}>
        {multiline ? (
          <textarea
            name={name}
            defaultValue={defaultValue}
            placeholder={placeholder}
            className="h-20 flex-1 resize-none border-0 bg-transparent p-0 py-3.5 font-sans text-[15px] font-medium text-ink-900 outline-none"
          />
        ) : (
          <input
            name={name}
            type={type}
            defaultValue={defaultValue ?? value}
            placeholder={placeholder}
            className={`flex-1 border-0 bg-transparent p-0 font-medium text-[15px] tracking-tight text-ink-900 outline-none ${type === 'number' ? 'font-num' : 'font-sans'}`}
          />
        )}
        {suffix && <span className="ml-2 font-sans text-[13px] font-bold uppercase text-ink-500">{suffix}</span>}
      </div>
      {hint && <span className="font-sans text-[11px] font-medium text-ink-500">{hint}</span>}
    </div>
  );
}

export function AdminChip({ children, variant = 'ink' }: { children: React.ReactNode; variant?: 'ink' | 'yellow' | 'green' | 'red' | 'paper' | 'soft' }) {
  const cls = {
    ink:    'bg-ink-900 text-white',
    yellow: 'bg-yellow-500 text-ink-900',
    green:  'bg-green-500 text-white',
    red:    'bg-red-500 text-white',
    paper:  'bg-white text-ink-900',
    soft:   'bg-green-100 text-green-700',
  }[variant];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border-2 border-ink-900 px-2 py-0.5 font-sans text-[9px] font-black uppercase tracking-wider ${cls}`}>{children}</span>
  );
}

export function SectionHead({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <div className="mb-3.5">
      {eyebrow && <div className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700">{eyebrow}</div>}
      <h2 className="mt-1 m-0 font-display text-2xl font-black italic leading-none tracking-tight text-ink-900">{title}<span className="text-green-500">.</span></h2>
    </div>
  );
}
