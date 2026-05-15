'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';

// Shared mobile-style admin layout wrapper
export function AdminShell({ children, title, back }: { children: React.ReactNode; title?: string; back?: string }) {
  const path = usePathname();

  return (
    <div style={{ minHeight: '100vh', background: 'var(--paper)', display: 'flex', flexDirection: 'column', maxWidth: 480, margin: '0 auto' }}>
      <AdminTopBar title={title} back={back} path={path} />
      <div style={{ flex: 1, overflowY: 'auto', paddingBottom: 80 }}>
        {children}
      </div>
      <AdminBottomNav path={path} />
    </div>
  );
}

function AdminTopBar({ title, back, path }: { title?: string; back?: string; path: string }) {
  const isLogin = path === '/admin/login';
  if (isLogin) return null;

  return (
    <div style={{ paddingTop: 20, paddingLeft: 18, paddingRight: 18, paddingBottom: 14, background: 'var(--paper)', borderBottom: '1px solid var(--ink-200)', display: 'flex', alignItems: 'center', gap: 12, position: 'sticky', top: 0, zIndex: 10 }}>
      {back ? (
        <Link href={back} style={{ width: 38, height: 38, borderRadius: 999, border: '2px solid var(--ink-900)', background: '#fff', boxShadow: '0 2px 0 var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', color: 'var(--ink-900)', flexShrink: 0 }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </Link>
      ) : (
        <div style={{ width: 38, height: 38, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Image src="/assets/turtle-logo.svg" width={30} height={30} alt="HUC" />
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1, flex: 1, minWidth: 0 }}>
        {!back && <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 17, letterSpacing: '-0.02em', color: 'var(--ink-900)' }}>HUC<span style={{ color: 'var(--green-500)' }}>.</span>5v5</span>}
        <span style={{ marginTop: back ? 0 : 3, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: back ? 15 : 10, letterSpacing: back ? '-0.01em' : '0.18em', color: back ? 'var(--ink-900)' : 'var(--ink-500)', textTransform: back ? 'none' : 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {title || (back ? '' : 'ADMIN · PORTAL')}
        </span>
      </div>
    </div>
  );
}

const TABS = [
  { href: '/admin/lich-tran', label: 'Lịch', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> },
  { href: '/admin/ket-qua',   label: 'Kết quả', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> },
  { href: '/admin/dia-thu',   label: 'Đĩa thủ', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
  { href: '/admin/mua-giai',  label: 'Mùa giải', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg> },
];

function AdminBottomNav({ path }: { path: string }) {
  if (path === '/admin/login') return null;
  return (
    <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 480, paddingBottom: 20, paddingTop: 10, paddingLeft: 8, paddingRight: 8, background: 'var(--paper)', borderTop: '2px solid var(--ink-900)', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, zIndex: 20 }}>
      {TABS.map(t => {
        const active = path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '6px 0', borderRadius: 10, background: active ? 'var(--green-500)' : 'transparent', border: '2px solid ' + (active ? 'var(--ink-900)' : 'transparent'), boxShadow: active ? '0 2px 0 var(--ink-900)' : 'none', color: active ? '#fff' : 'var(--ink-500)', textDecoration: 'none' }}>
            {t.icon}
            <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.04em', textTransform: 'uppercase', color: active ? '#fff' : 'var(--ink-500)' }}>{t.label}</span>
          </Link>
        );
      })}
    </div>
  );
}

// Shared sub-components used across admin screens
export function AdminButton({ variant = 'primary', children, onClick, icon, fullWidth, size = 'md', type = 'button' }: {
  variant?: 'primary' | 'secondary' | 'ghost' | 'ink' | 'danger';
  children: React.ReactNode;
  onClick?: () => void;
  icon?: React.ReactNode;
  fullWidth?: boolean;
  size?: 'sm' | 'md' | 'lg';
  type?: 'button' | 'submit';
}) {
  const v = { primary: { bg: 'var(--green-500)', fg: '#fff' }, secondary: { bg: '#fff', fg: 'var(--ink-900)' }, danger: { bg: 'var(--red-500)', fg: '#fff' }, ink: { bg: 'var(--ink-900)', fg: '#fff' }, ghost: { bg: 'transparent', fg: 'var(--ink-900)' } }[variant];
  const pad = size === 'lg' ? '14px 22px' : size === 'sm' ? '8px 14px' : '12px 18px';
  return (
    <button type={type} onClick={onClick} style={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: pad, width: fullWidth ? '100%' : 'auto', boxSizing: 'border-box', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: size === 'lg' ? 15 : size === 'sm' ? 12 : 14, letterSpacing: '-0.01em', borderRadius: 10, border: variant === 'ghost' ? '2px solid transparent' : '2px solid var(--ink-900)', boxShadow: variant === 'ghost' ? 'none' : '0 2px 0 var(--ink-900)', background: v.bg, color: v.fg, textAlign: 'center' }}>
      {icon}{children}
    </button>
  );
}

export function AdminField({ label, hint, value, placeholder, type = 'text', suffix, multiline, name, defaultValue }: {
  label: string; hint?: string; value?: string; placeholder?: string;
  type?: string; suffix?: string; multiline?: boolean; name?: string; defaultValue?: string;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>{label}</label>
      <div style={{ display: 'flex', alignItems: 'center', background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 10, boxShadow: '0 2px 0 var(--ink-900)', padding: '0 14px', minHeight: multiline ? 80 : 50 }}>
        {multiline ? (
          <textarea name={name} defaultValue={defaultValue} placeholder={placeholder} style={{ all: 'unset', flex: 1, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 15, color: 'var(--ink-900)', padding: '14px 0', resize: 'none', height: 80 }} />
        ) : (
          <input name={name} type={type} defaultValue={defaultValue ?? value} placeholder={placeholder} style={{ all: 'unset', flex: 1, fontFamily: type === 'number' ? 'var(--font-num)' : 'var(--font-sans)', fontWeight: 500, fontSize: 15, color: 'var(--ink-900)', letterSpacing: '-0.01em' }} />
        )}
        {suffix && <span style={{ marginLeft: 8, fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--ink-500)', fontSize: 13, textTransform: 'uppercase' }}>{suffix}</span>}
      </div>
      {hint && <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)' }}>{hint}</span>}
    </div>
  );
}

export function AdminChip({ children, variant = 'ink' }: { children: React.ReactNode; variant?: 'ink' | 'yellow' | 'green' | 'red' | 'paper' | 'soft' }) {
  const p = { ink: { bg: 'var(--ink-900)', fg: '#fff' }, yellow: { bg: 'var(--yellow-500)', fg: 'var(--ink-900)' }, green: { bg: 'var(--green-500)', fg: '#fff' }, red: { bg: 'var(--red-500)', fg: '#fff' }, paper: { bg: '#fff', fg: 'var(--ink-900)' }, soft: { bg: 'var(--green-100)', fg: 'var(--green-700)' } }[variant];
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 8px', background: p.bg, color: p.fg, border: '2px solid var(--ink-900)', borderRadius: 999, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase' }}>{children}</span>
  );
}

export function SectionHead({ eyebrow, title }: { eyebrow?: string; title: string }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {eyebrow && <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>{eyebrow}</div>}
      <h2 style={{ margin: '4px 0 0 0', fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 26, letterSpacing: '-0.025em', lineHeight: 1, color: 'var(--ink-900)' }}>{title}<span style={{ color: 'var(--green-500)' }}>.</span></h2>
    </div>
  );
}
