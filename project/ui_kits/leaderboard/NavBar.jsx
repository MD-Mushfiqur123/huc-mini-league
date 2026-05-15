function NavBar({ view, setView, onAddGame }) {
  const tabs = [
    { id: 'leaderboard', label: 'Bảng xếp hạng' },   // Leaderboard
    { id: 'matchdays',   label: 'Trận đấu' },         // Matchdays
  ];
  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 10,
      background: 'var(--paper)',
      borderBottom: '1px solid var(--ink-200)',
      padding: '0 24px', height: 68,
      display: 'flex', alignItems: 'center', gap: 24,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 999, background: 'var(--green-500)',
          border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <img src="../../assets/turtle-logo.svg" style={{ width: 28, height: 28 }} alt="" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
          <span style={{
            fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
            fontSize: 18, letterSpacing: '-0.02em', color: 'var(--ink-900)',
          }}>HUC<span style={{ color: 'var(--green-500)' }}>.</span>5v5</span>
          <span style={{
            fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 9,
            letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--ink-500)',
            marginTop: 2,
          }}>HAT LEAGUE · MÙA 3</span>
        </div>
      </div>

      <nav style={{ display: 'flex', gap: 4, marginLeft: 24 }}>
        {tabs.map(t => {
          const active = view === t.id;
          return (
            <button key={t.id} onClick={() => setView(t.id)} style={{
              padding: '8px 14px', borderRadius: 999,
              border: active ? '2px solid var(--ink-900)' : '2px solid transparent',
              background: active ? '#fff' : 'transparent',
              boxShadow: active ? '0 2px 0 var(--ink-900)' : 'none',
              fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13,
              color: active ? 'var(--ink-900)' : 'var(--ink-500)',
              cursor: 'pointer',
              letterSpacing: '-0.01em',
            }}>{t.label}</button>
          );
        })}
      </nav>

      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{
          fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12,
          color: 'var(--ink-500)', letterSpacing: '-0.01em',
        }}>Trận tới: <strong style={{ color: 'var(--ink-900)' }}>T7, 22/11 · 17:00</strong></span>
        <HUCButton variant="primary" onClick={onAddGame} icon={
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
        }>Ghi trận mới</HUCButton>
      </div>
    </header>
  );
}

window.NavBar = NavBar;
