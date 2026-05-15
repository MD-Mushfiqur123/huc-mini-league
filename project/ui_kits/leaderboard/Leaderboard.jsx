// Rank movement vs. last matchday. Only meaningful when the leaderboard is
// sorted by Score (the default). When the user sorts by another column the
// historical lastRank doesn't correspond to the displayed order — we render a
// faint "—" so the column doesn't pop in/out.
function RankMovement({ currentRank, lastRank, sortedByScore }) {
  if (!sortedByScore) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', color: 'var(--ink-300)', fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 14 }}>—</div>
    );
  }
  const delta = lastRank - currentRank; // positive = climbed
  const unchanged = delta === 0;
  const climbed = delta > 0;
  const palette = unchanged
    ? { bg: 'transparent',     fg: 'var(--ink-300)',  border: 'transparent',     icon: '—' }
    : climbed
      ? { bg: 'var(--green-100)', fg: 'var(--green-700)', border: 'var(--green-700)', icon: '▲' }
      : { bg: 'var(--red-100)',   fg: 'var(--red-600)',   border: 'var(--red-600)',   icon: '▼' };
  const label = unchanged
    ? 'Giữ nguyên hạng so với vòng trước'
    : (climbed ? `Lên ${delta} hạng so với vòng trước` : `Tụt ${Math.abs(delta)} hạng so với vòng trước`);
  return (
    <div style={{ display: 'flex', justifyContent: 'center' }} title={label}>
      <span style={{
        display: 'inline-flex', alignItems: 'center', gap: 3,
        padding: unchanged ? 0 : '2px 6px',
        borderRadius: 4,
        background: palette.bg,
        color: palette.fg,
        border: unchanged ? 'none' : `1px solid ${palette.border}`,
        fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic',
        fontSize: 12, letterSpacing: '-0.01em',
        fontVariantNumeric: 'tabular-nums',
      }}>
        <span style={{ fontStyle: 'normal', fontSize: 10, lineHeight: 1 }}>{palette.icon}</span>
        {!unchanged && <span>{Math.abs(delta)}</span>}
      </span>
    </div>
  );
}

function Leaderboard({ onPlayerClick, sortKey, setSortKey }) {
  const players = [...window.HUC_DATA.players].sort((a, b) => {
    const av = sortKey === 'score' ? computeScore(a) : a[sortKey];
    const bv = sortKey === 'score' ? computeScore(b) : b[sortKey];
    return bv - av;
  });

  // Ultimate-specific stat letters stay English. Each column has a Vietnamese
  // long description shown on hover.
  const cols = [
    { key: 'gp',  label: 'GP',  name: 'Games Played', desc: 'Số trận đã ra sân cả mùa.' },
    { key: 'g',   label: 'G',   name: 'Goals',         desc: 'Số lần bắt đĩa trong end zone để ghi điểm.' },
    { key: 'a',   label: 'A',   name: 'Assists',       desc: 'Đường chuyền cuối cho đồng đội ghi goal.' },
    { key: 'b',   label: 'B',   name: 'Blocks',        desc: 'Chặn đứng đường chuyền của đối phương — khoảnh khắc xoay chuyển trận.' },
    { key: 'd',   label: 'D',   name: 'Drops',         desc: 'Để tuột đĩa khi bắt — pha tấn công bị mất.' },
    { key: 't',   label: 'T',   name: 'Turnovers',     desc: 'Mất đĩa từ chuyền hỏng, throwaway hoặc bắt hụt.' },
    { key: 'stl', label: 'STL', name: 'Stalled',       desc: 'Bị đếm hết stall count (10 giây) khi đang cầm đĩa.' },
    { key: 'pp',  label: 'PP',  name: 'Points Played', desc: 'Tổng số points đĩa thủ có mặt trên sân cả mùa.' },
  ];

  // rank, movement, name(1fr), Score(64), 8 stats(40 each)
  const gridCols = '36px 44px minmax(0,1fr) 64px 40px 40px 40px 40px 40px 40px 40px 40px';

  return (
    <section style={{
      background: '#fff',
      border: '1px solid var(--ink-200)',
      borderRadius: 14,
      boxShadow: '0 4px 0 var(--ink-900)',
      overflow: 'hidden',
    }}>
      {/* header bar */}
      <div style={{
        padding: '18px 22px', borderBottom: '2px solid var(--ink-900)',
        background: 'var(--green-500)',
        display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16,
      }}>
        <div>
          <Eyebrow color="var(--ink-900)">MÙA 3 · VÒNG 4/8 · HAT LEAGUE</Eyebrow>
          <h1 style={{ margin: '4px 0 0 0', fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 36, letterSpacing: '-0.025em', color: '#fff', lineHeight: 1 }}>
            Bảng xếp hạng<span style={{ color: 'var(--ink-900)' }}>.</span>
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <span style={{
            padding: '6px 12px', background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 999,
            fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.08em', color: 'var(--ink-900)',
          }}>{players.length} ĐĨA THỦ</span>
          <span style={{
            padding: '6px 12px', background: 'var(--ink-900)', color: 'var(--yellow-500)',
            border: '2px solid var(--ink-900)', borderRadius: 999,
            fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.08em',
          }}>★ MVP RACE</span>
        </div>
      </div>

      {/* column header */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: gridCols,
        gap: 8, alignItems: 'center',
        padding: '12px 22px',
        background: 'var(--green-050)',
        borderBottom: '1px solid var(--ink-200)',
        fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10,
        letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)',
      }}>
        <div>#</div>
        <div title="Mức thay đổi so với vòng trước" style={{ textAlign: 'center' }}>±</div>
        <div>Đĩa thủ</div>

        {/* Score header — primary metric, with hover tooltip showing the formula */}
        <ScoreHeader active={sortKey === 'score'} onClick={() => setSortKey('score')} />

        {cols.map(c => {
          const active = sortKey === c.key;
          return <ColHeader key={c.key} col={c} active={active} onClick={() => setSortKey(c.key)} />;
        })}
      </div>

      {/* rows */}
      <div>
        {players.map((p, i) => {
          const rank = i + 1;
          const score = computeScore(p);
          return (
            <div key={p.id} onClick={() => onPlayerClick(p.id)} className="huc-row" style={{
              display: 'grid',
              gridTemplateColumns: gridCols,
              gap: 8, alignItems: 'center',
              padding: '14px 22px',
              borderBottom: '1px solid var(--ink-100)',
              cursor: 'pointer',
              background: rank <= 3 ? 'var(--green-050)' : '#fff',
            }}>
              <div><RankChip rank={rank} /></div>
              <RankMovement currentRank={rank} lastRank={p.lastRank} sortedByScore={sortKey === 'score'} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 14, letterSpacing: '-0.01em', color: 'var(--ink-900)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, color: 'var(--ink-500)' }}>
                    <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>{p.role}</span>
                    {p.mvps > 0 && (
                      <span style={{ marginLeft: 2, display: 'inline-flex', alignItems: 'center', gap: 3,
                        padding: '1px 5px', background: 'var(--ink-900)', color: 'var(--yellow-500)',
                        borderRadius: 999, fontWeight: 900, fontSize: 9, letterSpacing: '0.06em' }}>
                        ★ {p.mvps}
                      </span>
                    )}
                  </span>
                </div>

              {/* SCORE — primary metric, always emphasised */}
              <div style={{
                textAlign: 'right',
                fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums',
                fontWeight: 900, fontStyle: 'italic',
                fontSize: 22, lineHeight: 1, letterSpacing: '-0.02em',
                color: rank === 1 ? 'var(--green-700)' : 'var(--ink-900)',
              }}>{formatScore(score)}</div>

              {cols.map(c => {
                const v = p[c.key];
                const active = sortKey === c.key;
                return (
                  <div key={c.key} style={{
                    textAlign: 'right',
                    fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums',
                    fontWeight: active ? 900 : 700,
                    fontStyle: active ? 'italic' : 'normal',
                    fontSize: active ? 17 : 15,
                    color: active ? 'var(--green-700)' : 'var(--ink-700)',
                  }}>{v}</div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* footer */}
      <div style={{
        padding: '14px 22px',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)',
        background: 'var(--green-050)',
      }}>
        <span>Cập nhật 2 phút trước</span>
        <span>Chạm hàng → hồ sơ đĩa thủ</span>
      </div>
    </section>
  );
}

function ScoreHeader({ active, onClick }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end' }}
    >
      <button onClick={onClick} title={SCORE_FORMULA} style={{
        all: 'unset', cursor: 'pointer',
        display: 'inline-flex', alignItems: 'center', gap: 5,
        padding: '3px 7px', borderRadius: 4,
        background: active ? 'var(--ink-900)' : 'transparent',
        color: active ? 'var(--yellow-500)' : 'var(--ink-900)',
        fontFamily: 'var(--font-sans)', fontWeight: 900,
        fontSize: 10, letterSpacing: '0.14em',
        border: active ? '1px solid var(--ink-900)' : '1px dashed var(--ink-500)',
      }}>
        ĐIỂM
        <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="8" cy="8" r="6.5"/><path d="M8 6.5v.5M8 9v3" strokeLinecap="round"/><circle cx="8" cy="5.2" r="0.8" fill="currentColor"/></svg>
        {active && <span style={{ fontSize: 9 }}>▼</span>}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', right: 0, zIndex: 30,
          background: '#fff', border: '2px solid var(--ink-900)',
          borderRadius: 10, padding: '14px 16px',
          boxShadow: '0 6px 24px -8px rgba(15,20,16,0.25), 0 2px 0 var(--ink-900)',
          minWidth: 320,
        }}>
          {/* arrow */}
          <span style={{ position: 'absolute', top: -8, right: 20, width: 12, height: 12, background: '#fff', borderTop: '2px solid var(--ink-900)', borderLeft: '2px solid var(--ink-900)', transform: 'rotate(45deg)' }} />
          <ScoreFormula />
        </div>
      )}
    </div>
  );
}

function formatScore(s) {
  // Show .5 when half, otherwise integer
  return Number.isInteger(s) ? s : s.toFixed(1);
}

function ColHeader({ col, active, onClick }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      style={{ position: 'relative', display: 'flex', justifyContent: 'flex-end' }}
    >
      <button onClick={onClick} style={{
        all: 'unset', cursor: 'pointer',
        textAlign: 'right',
        color: active ? 'var(--yellow-500)' : 'var(--ink-500)',
        background: active ? 'var(--ink-900)' : 'transparent',
        padding: '3px 6px', borderRadius: 4,
        fontWeight: active ? 900 : 800,
        fontSize: 10, letterSpacing: '0.14em',
        display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4,
        transition: 'background 120ms cubic-bezier(0.2,0.7,0.2,1)',
      }}>
        {col.label}
        {active && <span style={{ fontSize: 9 }}>▼</span>}
      </button>
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 20,
          background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 8,
          boxShadow: '0 4px 0 var(--ink-900)',
          padding: '9px 12px', minWidth: 180, maxWidth: 240, textAlign: 'left',
        }}>
          <span style={{ position: 'absolute', top: -8, right: 14, width: 12, height: 12, background: '#fff', borderTop: '2px solid var(--ink-900)', borderLeft: '2px solid var(--ink-900)', transform: 'rotate(45deg)' }} />
          <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, letterSpacing: '0.06em', color: 'var(--ink-900)', textTransform: 'uppercase' }}>{col.name}</div>
          <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, lineHeight: 1.45, color: 'var(--ink-700)' }}>{col.desc}</div>
        </div>
      )}
    </div>
  );
}

window.Leaderboard = Leaderboard;
window.formatScore = formatScore;
