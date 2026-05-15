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
  ];

  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 10,
      background: 'var(--paper)',
      borderBottom: '1px solid var(--ink-200)',
      padding: '0 24px', height: 68,
      display: 'flex', alignItems: 'center', gap: 24,
    }}>
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 999, background: 'var(--green-500)',
          border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Image src="/assets/turtle-logo.svg" width={28} height={28} alt="HUC" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 18, letterSpacing: '-0.02em', color: 'var(--ink-900)' }}>
            HUC<span style={{ color: 'var(--green-500)' }}>.</span>5v5
          </span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--ink-500)', marginTop: 2 }}>
            HAT LEAGUE · {season}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <nav style={{ display: 'flex', gap: 4, marginLeft: 24 }}>
        {tabs.map(t => {
          const active = t.href === '/' ? path === '/' : path.startsWith(t.href);
          return (
            <Link key={t.href} href={t.href} style={{
              display: 'inline-block',
              padding: '8px 14px', borderRadius: 999,
              border: active ? '2px solid var(--ink-900)' : '2px solid transparent',
              background: active ? '#fff' : 'transparent',
              boxShadow: active ? '0 2px 0 var(--ink-900)' : 'none',
              fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13,
              color: active ? 'var(--ink-900)' : 'var(--ink-500)',
              letterSpacing: '-0.01em', textDecoration: 'none',
            }}>{t.label}</Link>
          );
        })}
      </nav>

      {/* Right side */}
      {nextGame && (
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12, color: 'var(--ink-500)' }}>
            Trận tới: <strong style={{ color: 'var(--ink-900)' }}>{nextGame}</strong>
          </span>
        </div>
      )}
    </header>
  );
}
