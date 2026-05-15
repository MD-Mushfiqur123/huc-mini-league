// Shared atoms used across the leaderboard UI kit.
// IMPORTANT: this file uses HUC- prefix on every style object to avoid collisions.

const HUC_TEAM = (id) => window.HUC_DATA.teams.find(t => t.id === id);
const HUC_PLAYER = (id) => window.HUC_DATA.players.find(p => p.id === id);

function RankChip({ rank }) {
  const palette = {
    1: { bg: 'var(--yellow-500)', fg: 'var(--ink-900)', bd: 'var(--ink-900)', sh: 'var(--ink-900)' },
    2: { bg: '#fff',              fg: 'var(--ink-900)', bd: 'var(--ink-900)', sh: 'var(--ink-900)' },
    3: { bg: 'var(--ink-900)',    fg: '#fff',           bd: 'var(--ink-900)', sh: 'var(--ink-900)' },
  };
  const muted = { bg: 'var(--green-100)', fg: 'var(--ink-700)', bd: 'var(--ink-300)', sh: 'var(--ink-300)' };
  const p = palette[rank] || muted;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 32, height: 32, borderRadius: 999,
      background: p.bg, color: p.fg,
      border: `2px solid ${p.bd}`,
      boxShadow: `0 2px 0 ${p.sh}`,
      fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 15,
      fontVariantNumeric: 'tabular-nums',
    }}>{rank}</span>
  );
}

function TeamBadge({ teamId, size = 'sm' }) {
  const team = HUC_TEAM(teamId);
  if (!team) return null;
  const padding = size === 'lg' ? '4px 10px 4px 4px' : '2px 8px 2px 4px';
  const fontSize = size === 'lg' ? 13 : 11;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding, background: '#fff',
      border: '2px solid var(--ink-900)', borderRadius: 6,
      fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize,
      letterSpacing: '0.06em', color: 'var(--ink-900)',
    }}>
      <span style={{ width: 14, height: 14, borderRadius: 999, background: team.color, border: '1.5px solid var(--ink-900)', boxSizing: 'border-box' }} />
      {team.name}
    </span>
  );
}

function WLDChip({ kind, label }) {
  const palettes = {
    W: { bg: 'var(--green-500)', fg: '#fff' },
    L: { bg: 'var(--red-500)',   fg: '#fff' },
    D: { bg: 'var(--yellow-500)', fg: 'var(--ink-900)' },
  };
  const p = palettes[kind] || palettes.D;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      minWidth: 22, height: 22, padding: '0 6px',
      borderRadius: 4, background: p.bg, color: p.fg,
      border: '2px solid var(--ink-900)',
      fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, letterSpacing: '0.04em',
    }}>{label || kind}</span>
  );
}

function Avatar({ name, team, size = 40 }) {
  const initials = name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: size, height: size, borderRadius: 999,
      background: 'var(--yellow-500)',
      border: '2px solid var(--ink-900)',
      fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
      fontSize: Math.round(size * 0.38), color: 'var(--ink-900)',
      letterSpacing: '-0.02em',
      flex: '0 0 auto',
    }}>{initials}</span>
  );
}

function StatTile({ label, value, accent }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
      <span style={{
        fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums',
        fontWeight: 900, fontStyle: 'italic',
        fontSize: 36, lineHeight: 1, letterSpacing: '-0.02em',
        color: accent || 'var(--ink-900)',
      }}>{value}</span>
      <span style={{
        fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10,
        letterSpacing: '0.12em', textTransform: 'uppercase',
        color: 'var(--ink-500)',
      }}>{label}</span>
    </div>
  );
}

function Eyebrow({ children, color }) {
  return <div style={{
    fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11,
    letterSpacing: '0.14em', textTransform: 'uppercase',
    color: color || 'var(--green-700)',
  }}>{children}</div>;
}

function HUCButton({ variant = 'primary', children, onClick, icon }) {
  const styles = {
    primary:   { bg: 'var(--green-500)', fg: '#fff' },
    secondary: { bg: '#fff', fg: 'var(--ink-900)' },
    ghost:     { bg: 'transparent', fg: 'var(--ink-900)' },
  };
  const s = styles[variant];
  const ghost = variant === 'ghost';
  return (
    <button onClick={onClick} className="huc-btn" style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      padding: '10px 16px', fontFamily: 'var(--font-sans)',
      fontWeight: 700, fontSize: 13, letterSpacing: '-0.01em',
      borderRadius: 8, cursor: 'pointer',
      border: ghost ? '2px solid transparent' : '2px solid var(--ink-900)',
      boxShadow: ghost ? 'none' : '0 2px 0 var(--ink-900)',
      background: s.bg, color: s.fg,
      transition: 'all 120ms cubic-bezier(0.2,0.7,0.2,1)',
    }}>
      {icon}
      {children}
    </button>
  );
}

Object.assign(window, {
  HUC_TEAM, HUC_PLAYER,
  RankChip, TeamBadge, WLDChip, Avatar, StatTile, Eyebrow, HUCButton,
  computeScore, computeGameScore, SCORE_FORMULA, ScoreFormula,
});

// Season score:  (Σ team_pts − Σ opp_pts) / 2  +  A + G + B  −  (T + D) / 2  −  STL
// `pd` on the player object already stores Σ(team_pts − opp_pts) across their games.
function computeScore(p) {
  return p.pd / 2 + p.a + p.g + p.b - (p.t + p.d) / 2 - p.stl;
}

// Per-game score — used inside the player profile game-history cards.
function computeGameScore(g) {
  return (g.teamPts - g.oppPts) / 2 + g.a + g.g + g.b - (g.t + g.d) / 2 - g.stl;
}

const SCORE_FORMULA = '(team pts − opp pts) ÷ 2  +  A + G + B  −  (T + D) ÷ 2  −  STL';

// Static, presentation-grade formula tooltip body — used by the Score column header.
function ScoreFormula() {
  const Token = ({ children, kind }) => {
    const palette = {
      pos:   { bg: 'var(--green-100)',  fg: 'var(--green-700)' },
      neg:   { bg: 'var(--red-100)',    fg: 'var(--red-600)'   },
      neutral: { bg: 'var(--ink-100)',  fg: 'var(--ink-700)'   },
    };
    const p = palette[kind] || palette.neutral;
    return (
      <span style={{
        display: 'inline-flex', alignItems: 'center',
        padding: '3px 7px', borderRadius: 5,
        background: p.bg, color: p.fg,
        fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 12,
        letterSpacing: '0.02em',
      }}>{children}</span>
    );
  };
  const Sym = ({ children }) => <span style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 13, color: 'var(--ink-700)', padding: '0 2px' }}>{children}</span>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 280 }}>
      <div>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-500)', textTransform: 'uppercase' }}>CÔNG THỨC TÍNH ĐIỂM</div>
        <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 4, rowGap: 6 }}>
          <Token kind="pos">PD</Token><Sym>÷</Sym><Sym>2</Sym>
          <Sym>+</Sym><Token kind="pos">A</Token>
          <Sym>+</Sym><Token kind="pos">G</Token>
          <Sym>+</Sym><Token kind="pos">B</Token>
          <Sym>−</Sym><Token kind="neg">(T+D)</Token><Sym>÷</Sym><Sym>2</Sym>
          <Sym>−</Sym><Token kind="neg">STL</Token>
        </div>
      </div>
      <div style={{ fontFamily: 'var(--font-sans)', fontSize: 12, lineHeight: 1.5, color: 'var(--ink-500)' }}>
        <strong style={{ color: 'var(--ink-900)' }}>PD</strong> = tổng (điểm đội − điểm đối thủ) qua các trận đã đấu.
        <br/>
        <strong style={{ color: 'var(--ink-900)' }}>B</strong> = blocks (chặn chuyền). <strong style={{ color: 'var(--ink-900)' }}>D</strong> = drops (rơi đĩa khi bắt).
      </div>
    </div>
  );
}
