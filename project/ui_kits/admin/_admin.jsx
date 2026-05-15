// HUC Admin — shared atoms and shell components.
// Mobile-first. Lives inside the iOS device frame.
// Naming: every style object is prefixed `ad*` to avoid global collisions.

// ─────────────────────────────────────────────────────────────
// AdminTopBar — replaces iOS nav. HUC mark + admin badge + optional back.
// ─────────────────────────────────────────────────────────────
function AdminTopBar({ title, back, action }) {
  return (
    <div style={{
      paddingTop: 54,         // clear iOS status bar
      paddingLeft: 18, paddingRight: 18, paddingBottom: 14,
      background: 'var(--paper)',
      borderBottom: '1px solid var(--ink-200)',
      display: 'flex', alignItems: 'center', gap: 12,
    }}>
      {back ? (
        <button onClick={back} style={{
          all: 'unset', cursor: 'pointer',
          width: 38, height: 38, borderRadius: 999,
          border: '2px solid var(--ink-900)', background: '#fff',
          boxShadow: '0 2px 0 var(--ink-900)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
      ) : (
        <div style={{
          width: 38, height: 38, borderRadius: 999, background: 'var(--green-500)',
          border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flex: '0 0 auto',
        }}>
          <img src="../../assets/turtle-logo.svg" style={{ width: 30, height: 30 }} alt="" />
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1, minWidth: 0, flex: 1 }}>
        {!back && (
          <span style={{
            fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
            fontSize: 17, letterSpacing: '-0.02em', color: 'var(--ink-900)',
          }}>HUC<span style={{ color: 'var(--green-500)' }}>.</span>5v5</span>
        )}
        <span style={{
          marginTop: back ? 0 : 3,
          fontFamily: 'var(--font-sans)', fontWeight: 800,
          fontSize: back ? 15 : 10,
          letterSpacing: back ? '-0.01em' : '0.18em',
          color: back ? 'var(--ink-900)' : 'var(--ink-500)',
          textTransform: back ? 'none' : 'uppercase',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{title || (back ? '' : 'ADMIN · MÙA 3')}</span>
      </div>

      {action}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// AdminBottomNav — four primary surfaces.
// ─────────────────────────────────────────────────────────────
function AdminBottomNav({ active }) {
  const tabs = [
    { id: 'schedule',  label: 'Lịch',     icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> },
    { id: 'results',   label: 'Kết quả',  icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> },
    { id: 'players',   label: 'Đĩa thủ',  icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg> },
    { id: 'seasons',   label: 'Mùa giải', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg> },
  ];
  return (
    <div style={{
      position: 'absolute', bottom: 0, left: 0, right: 0,
      paddingBottom: 26, paddingTop: 10, paddingLeft: 8, paddingRight: 8,
      background: 'var(--paper)',
      borderTop: '2px solid var(--ink-900)',
      display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4,
    }}>
      {tabs.map(t => {
        const isActive = active === t.id;
        return (
          <div key={t.id} style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
            padding: '6px 0',
            borderRadius: 10,
            background: isActive ? 'var(--green-500)' : 'transparent',
            border: '2px solid ' + (isActive ? 'var(--ink-900)' : 'transparent'),
            boxShadow: isActive ? '0 2px 0 var(--ink-900)' : 'none',
            color: isActive ? '#fff' : 'var(--ink-500)',
          }}>
            {t.icon}
            <span style={{
              fontFamily: 'var(--font-sans)', fontWeight: 800,
              fontSize: 10, letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: isActive ? '#fff' : 'var(--ink-500)',
            }}>{t.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// AdminScreen — wraps a screen with top bar + content + bottom nav.
// Pass `noBottomNav` for full-bleed screens like login.
// ─────────────────────────────────────────────────────────────
function AdminScreen({ children, topBar, activeTab, noBottomNav, contentStyle }) {
  return (
    <div style={{
      position: 'relative',
      width: '100%', height: '100%',
      background: 'var(--paper)',
      display: 'flex', flexDirection: 'column',
      fontFamily: 'var(--font-sans)', color: 'var(--ink-900)',
    }}>
      {topBar}
      <div style={{
        flex: 1, overflowY: 'auto', overflowX: 'hidden',
        paddingBottom: noBottomNav ? 0 : 92,
        ...(contentStyle || {}),
      }}>
        {children}
      </div>
      {!noBottomNav && <AdminBottomNav active={activeTab} />}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// AdminButton — primary / secondary / ghost. Mobile-sized.
// ─────────────────────────────────────────────────────────────
function AdminButton({ variant = 'primary', children, onClick, icon, fullWidth, size = 'md' }) {
  const variants = {
    primary:   { bg: 'var(--green-500)', fg: '#fff' },
    secondary: { bg: '#fff', fg: 'var(--ink-900)' },
    danger:    { bg: 'var(--red-500)', fg: '#fff' },
    ink:       { bg: 'var(--ink-900)', fg: '#fff' },
    ghost:     { bg: 'transparent', fg: 'var(--ink-900)' },
  };
  const v = variants[variant];
  const isGhost = variant === 'ghost';
  const pad = size === 'lg' ? '14px 22px' : size === 'sm' ? '8px 14px' : '12px 18px';
  return (
    <button onClick={onClick} style={{
      all: 'unset', cursor: 'pointer',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      padding: pad,
      width: fullWidth ? '100%' : 'auto',
      boxSizing: 'border-box',
      fontFamily: 'var(--font-sans)', fontWeight: 800,
      fontSize: size === 'lg' ? 15 : size === 'sm' ? 12 : 14,
      letterSpacing: '-0.01em',
      borderRadius: 10,
      border: isGhost ? '2px solid transparent' : '2px solid var(--ink-900)',
      boxShadow: isGhost ? 'none' : '0 2px 0 var(--ink-900)',
      background: v.bg, color: v.fg,
      textAlign: 'center',
    }}>
      {icon}
      {children}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────
// AdminField — labeled input. Spacious, breathing room.
// ─────────────────────────────────────────────────────────────
function AdminField({ label, hint, value, placeholder, type = 'text', prefix, suffix, multiline }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label style={{
        fontFamily: 'var(--font-sans)', fontWeight: 800,
        fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase',
        color: 'var(--ink-500)',
      }}>{label}</label>
      <div style={{
        display: 'flex', alignItems: 'center',
        background: '#fff',
        border: '2px solid var(--ink-900)', borderRadius: 10,
        boxShadow: '0 2px 0 var(--ink-900)',
        padding: '0 14px',
        minHeight: multiline ? 80 : 50,
      }}>
        {prefix && <span style={{ marginRight: 8, fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--ink-500)', fontSize: 14 }}>{prefix}</span>}
        <div style={{
          flex: 1,
          fontFamily: type === 'num' ? 'var(--font-num)' : 'var(--font-sans)',
          fontWeight: value ? 700 : 500,
          fontSize: 15,
          color: value ? 'var(--ink-900)' : 'var(--ink-300)',
          letterSpacing: '-0.01em',
          padding: multiline ? '14px 0' : '0',
          whiteSpace: multiline ? 'pre-wrap' : 'nowrap',
          overflow: 'hidden', textOverflow: 'ellipsis',
        }}>{value || placeholder}</div>
        {suffix && <span style={{ marginLeft: 8, fontFamily: 'var(--font-sans)', fontWeight: 700, color: 'var(--ink-500)', fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{suffix}</span>}
      </div>
      {hint && <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)', letterSpacing: '-0.01em' }}>{hint}</span>}
    </div>
  );
}

// Pill chip used a lot in admin: counts, statuses, etc.
function AdminChip({ children, variant = 'ink' }) {
  const palettes = {
    ink:    { bg: 'var(--ink-900)',    fg: '#fff' },
    yellow: { bg: 'var(--yellow-500)', fg: 'var(--ink-900)' },
    green:  { bg: 'var(--green-500)',  fg: '#fff' },
    red:    { bg: 'var(--red-500)',    fg: '#fff' },
    paper:  { bg: '#fff',              fg: 'var(--ink-900)' },
    soft:   { bg: 'var(--green-100)',  fg: 'var(--green-700)' },
  };
  const p = palettes[variant];
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: '3px 8px',
      background: p.bg, color: p.fg,
      border: '2px solid var(--ink-900)', borderRadius: 999,
      fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 9,
      letterSpacing: '0.1em', textTransform: 'uppercase',
    }}>{children}</span>
  );
}

// Section header inside a screen — eyebrow + title.
function SectionHead({ eyebrow, title, action }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginBottom: 12 }}>
      <div>
        {eyebrow && <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>{eyebrow}</div>}
        <h2 style={{
          margin: '4px 0 0 0',
          fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
          fontSize: 26, letterSpacing: '-0.025em', lineHeight: 1,
          color: 'var(--ink-900)',
        }}>{title}<span style={{ color: 'var(--green-500)' }}>.</span></h2>
      </div>
      {action}
    </div>
  );
}

Object.assign(window, {
  AdminTopBar, AdminBottomNav, AdminScreen,
  AdminButton, AdminField, AdminChip, SectionHead,
});
