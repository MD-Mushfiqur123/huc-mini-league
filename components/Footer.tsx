import Image from 'next/image';

export default function Footer() {
  const socials = [
    { id: 'facebook', label: 'Facebook', href: '#', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
    )},
    { id: 'youtube', label: 'YouTube', href: '#', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>
    )},
  ];

  return (
    <footer style={{ borderTop: '1px solid var(--ink-200)', background: 'var(--paper)', marginTop: 32 }}>
      <div style={{ maxWidth: 1240, margin: '0 auto', padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 28, height: 28, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Image src="/assets/turtle-logo.svg" width={22} height={22} alt="" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 14, letterSpacing: '-0.02em', color: 'var(--ink-900)' }}>HUC<span style={{ color: 'var(--green-500)' }}>.</span>5v5</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)' }}>Hanoi Ultimate Club · Mini Hat League</span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)', marginRight: 4 }}>Theo dõi</span>
          {socials.map(s => (
            <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="huc-social" style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '6px 12px 6px 10px', borderRadius: 999,
              border: '2px solid var(--ink-900)', background: '#fff',
              boxShadow: '0 2px 0 var(--ink-900)',
              fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12,
              color: 'var(--ink-900)', textDecoration: 'none',
            }}>
              {s.icon}{s.label}
            </a>
          ))}
        </div>
      </div>
      <div style={{ maxWidth: 1240, margin: '0 auto', padding: '10px 24px 22px', display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)', borderTop: '1px dashed var(--ink-200)' }}>
        <span>© 2026 Hanoi Ultimate Club</span>
        <span>Làm bằng ♥ tại Hà Nội</span>
      </div>
    </footer>
  );
}
