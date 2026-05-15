// Full-page player profile — focus is the per-game history.
// Reached from the leaderboard by tapping a row. "← Quay lại" returns to the
// landing page.

function PlayerProfile({ playerId, onBack }) {
  if (!playerId) return null;
  const p = HUC_PLAYER(playerId);
  const log = window.HUC_DATA.playerLogs[playerId] || generateFakeLog(p);
  const perGame = (n) => (n / p.gp).toFixed(1);
  const score = computeScore(p);

  // sparkline of goals + assists per matchday
  const points = log.map(g => g.g + g.a);
  const maxPt = Math.max(...points, 1);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* back */}
      <button onClick={onBack} style={{
        all: 'unset', display: 'inline-flex', alignItems: 'center', gap: 8,
        cursor: 'pointer', alignSelf: 'flex-start',
        padding: '6px 12px 6px 8px', borderRadius: 999,
        border: '2px solid var(--ink-900)', background: '#fff',
        boxShadow: '0 2px 0 var(--ink-900)',
        fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12,
        color: 'var(--ink-900)', letterSpacing: '-0.01em',
      }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        Quay lại
      </button>

      {/* HERO ────────────────────────────────────────────── */}
      <section style={{
        background: 'var(--green-500)',
        border: '2px solid var(--ink-900)',
        borderRadius: 16,
        boxShadow: '0 4px 0 var(--ink-900)',
        padding: '28px 32px',
        display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 28, alignItems: 'center',
      }}>
        <Avatar name={p.name} size={92} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <Eyebrow color="var(--ink-900)">HỒ SƠ ĐĨA THỦ · #{p.num} · {p.role}</Eyebrow>
          <h1 style={{
            margin: 0, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
            fontSize: 'clamp(36px, 5vw, 56px)', letterSpacing: '-0.025em',
            color: 'var(--ink-900)', lineHeight: 0.95,
          }}>{p.name}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            <span style={{
              padding: '5px 11px', background: 'var(--ink-900)', color: '#fff',
              borderRadius: 999, fontFamily: 'var(--font-sans)', fontWeight: 800,
              fontSize: 11, letterSpacing: '0.08em',
            }}>{p.streak} STREAK</span>
            {p.mvps > 0 && (
              <span style={{
                padding: '5px 11px', background: 'var(--yellow-500)', color: 'var(--ink-900)',
                border: '2px solid var(--ink-900)', borderRadius: 999,
                fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, letterSpacing: '0.08em',
              }}>★ {p.mvps} MVP{p.mvps > 1 ? 'S' : ''}</span>
            )}
            <AppearanceBadge apps={p.apps} />
          </div>
        </div>
        <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
          <span style={{
            fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic',
            fontSize: 84, lineHeight: 0.85, letterSpacing: '-0.03em', color: 'var(--ink-900)',
            fontVariantNumeric: 'tabular-nums',
          }}>{formatScore(score)}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-900)' }}>ĐIỂM · MÙA</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--ink-900)', opacity: 0.7 }}>{p.gp} trận đã đấu</span>
        </div>
      </section>

      {/* SEASON TILES ────────────────────────────────────── */}
      <section>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 28, letterSpacing: '-0.02em' }}>Cả mùa.</h2>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 13, color: 'var(--ink-500)' }}>Trung bình {perGame(p.g)} G · {perGame(p.a)} A · {perGame(p.t)} T mỗi trận</span>
        </div>
        <div style={{
          background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12,
          boxShadow: '0 4px 0 var(--ink-900)',
          padding: '20px 24px',
          display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 12,
        }}>
          <SeasonTile label="Goals"    value={p.g} accent="var(--green-700)" />
          <SeasonTile label="Assists"  value={p.a} />
          <SeasonTile label="Blocks"   value={p.b} />
          <SeasonTile label="Drops"    value={p.d} accent={p.d > 6 ? 'var(--red-500)' : 'var(--ink-900)'} />
          <SeasonTile label="Turns"    value={p.t} accent={p.t > 8 ? 'var(--red-500)' : 'var(--ink-900)'} />
          <SeasonTile label="Stalled"  value={p.stl} accent={p.stl > 2 ? 'var(--red-500)' : 'var(--ink-900)'} />
        </div>
      </section>

      {/* SPARKLINE ────────────────────────────────────────── */}
      <section style={{
        background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12,
        boxShadow: '0 4px 0 var(--ink-900)',
        padding: '18px 24px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 }}>
          <div>
            <Eyebrow>GOALS + ASSISTS PER VÒNG</Eyebrow>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 13, color: 'var(--ink-500)', marginTop: 4 }}>Đỉnh cao: vòng {log.indexOf(log.find(g => (g.g+g.a) === maxPt)) + 1} · {maxPt} điểm trực tiếp</div>
          </div>
        </div>
        <Sparkline log={log} maxPt={maxPt} />
      </section>

      {/* GAME HISTORY ────────────────────────────────────── */}
      <section>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 32, letterSpacing: '-0.025em' }}>
            Lịch sử trận<span style={{ color: 'var(--green-500)' }}>.</span>
          </h2>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 13, color: 'var(--ink-500)' }}>{log.length} trận · mới nhất trước</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[...log].reverse().map((g, i) => <GameHistoryCard key={i} g={g} player={p} />)}
        </div>
      </section>
    </div>
  );
}

function AppearanceBadge({ apps }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 10px 4px 6px',
      background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 999,
      fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11, letterSpacing: '0.04em',
      color: 'var(--ink-900)',
    }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 10, height: 10, borderRadius: 999, background: 'var(--green-500)', border: '1.5px solid var(--ink-900)' }} />
        {apps.green}×
      </span>
      <span style={{ color: 'var(--ink-300)' }}>·</span>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <span style={{ width: 10, height: 10, borderRadius: 999, background: 'var(--red-500)', border: '1.5px solid var(--ink-900)' }} />
        {apps.red}×
      </span>
    </span>
  );
}

function SeasonTile({ label, value, accent }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '0 4px', borderLeft: '1px solid var(--ink-100)', paddingLeft: 14 }}>
      <span style={{
        fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums',
        fontWeight: 900, fontStyle: 'italic',
        fontSize: 36, lineHeight: 1, letterSpacing: '-0.02em',
        color: accent || 'var(--ink-900)',
      }}>{value}</span>
      <span style={{
        fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10,
        letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)',
      }}>{label}</span>
    </div>
  );
}

function Sparkline({ log, maxPt }) {
  const W = 800, H = 110, padX = 14, padY = 12;
  const w = W - padX*2;
  const h = H - padY*2;
  const pts = log.map((g, i) => {
    const x = padX + (log.length === 1 ? w/2 : (i / (log.length - 1)) * w);
    const y = padY + h - ((g.g + g.a) / maxPt) * h;
    return { x, y, g };
  });
  const d = pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {/* baseline */}
      <line x1={padX} x2={W-padX} y1={H-padY} y2={H-padY} stroke="var(--ink-200)" strokeWidth="1" />
      {/* fill */}
      <path d={`${d} L ${pts[pts.length-1].x} ${H-padY} L ${pts[0].x} ${H-padY} Z`} fill="rgba(116,187,1,0.18)" />
      {/* line */}
      <path d={d} fill="none" stroke="var(--green-700)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {/* dots + labels */}
      {pts.map((pt, i) => (
        <g key={i}>
          <circle cx={pt.x} cy={pt.y} r="6" fill="#fff" stroke="var(--ink-900)" strokeWidth="2" />
          <text x={pt.x} y={pt.y - 12} textAnchor="middle" style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontSize: 13 }} fill="var(--ink-900)">{pt.g.g + pt.g.a}</text>
          <text x={pt.x} y={H - 0} textAnchor="middle" style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 10, letterSpacing: '0.08em' }} fill="var(--ink-500)">V{pt.g.md}</text>
        </g>
      ))}
    </svg>
  );
}

function GameHistoryCard({ g, player }) {
  const team = HUC_TEAM(g.team);
  const opp = HUC_TEAM(g.vs);
  const won = g.result === 'W';
  const gameScore = computeGameScore(g);
  const stats = [
    { label: 'G',   v: g.g,   accent: 'var(--green-700)' },
    { label: 'A',   v: g.a },
    { label: 'B',   v: g.b },
    { label: 'D',   v: g.d,   accent: g.d > 1 ? 'var(--red-500)' : null },
    { label: 'T',   v: g.t,   accent: g.t > 2 ? 'var(--red-500)' : null },
    { label: 'STL', v: g.stl, accent: g.stl > 0 ? 'var(--red-500)' : null },
  ];
  return (
    <article style={{
      background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12,
      boxShadow: '0 4px 0 var(--ink-900)',
      overflow: 'hidden',
    }}>
      {/* strip */}
      <div style={{
        background: team.color,
        borderBottom: '2px solid var(--ink-900)',
        padding: '12px 20px',
        display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: 16, alignItems: 'center',
      }}>
        <span style={{
          padding: '4px 10px', background: 'var(--ink-900)', color: '#fff',
          borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, letterSpacing: '0.14em',
        }}>VÒNG {g.md}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: 'var(--ink-900)' }}>
          {/* the team-color disc says everything; no team-name label */}
          <span style={{
            width: 22, height: 22, borderRadius: 999,
            background: team.color, border: '2px solid var(--ink-900)',
            boxShadow: '0 2px 0 var(--ink-900)',
            flex: '0 0 auto',
          }} />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 18, letterSpacing: '-0.02em' }}>
            vs
          </span>
          <span style={{ width: 22, height: 22, borderRadius: 999, background: opp.color, border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)', flex: '0 0 auto' }} />
          <span style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontVariantNumeric: 'tabular-nums', fontSize: 16 }}>{g.score}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {g.mvp && (
            <span style={{
              padding: '4px 10px', background: 'var(--yellow-500)', color: 'var(--ink-900)',
              border: '2px solid var(--ink-900)', borderRadius: 999,
              fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, letterSpacing: '0.08em',
            }}>★ MVP</span>
          )}
          <WLDChip kind={g.result} label={won ? 'THẮNG' : 'THUA'} />
        </div>
      </div>
      {/* stat grid + per-game score */}
      <div style={{
        display: 'grid', gridTemplateColumns: '120px 1fr',
        padding: '14px 20px',
      }}>
        {/* per-game Score on the left, big */}
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4,
          paddingRight: 16, borderRight: '1px solid var(--ink-100)',
        }}>
          <span style={{
            fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums',
            fontWeight: 900, fontStyle: 'italic',
            fontSize: 40, lineHeight: 1, letterSpacing: '-0.025em',
            color: gameScore >= 0 ? 'var(--green-700)' : 'var(--red-500)',
          }}>{formatScore(gameScore)}</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-500)' }}>ĐIỂM</span>
        </div>
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)',
          paddingLeft: 16,
        }}>
          {stats.map((s, i) => (
            <div key={i} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4,
              padding: '0 8px',
              borderLeft: i === 0 ? 'none' : '1px solid var(--ink-100)',
            }}>
              <span style={{
                fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums',
                fontWeight: 900, fontStyle: 'italic', fontSize: 26, lineHeight: 1,
                letterSpacing: '-0.02em', color: s.accent || 'var(--ink-900)',
              }}>{s.v}</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', color: 'var(--ink-500)' }}>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

function generateFakeLog(p) {
  const out = [];
  let remG = p.g, remA = p.a, remB = p.b, remD = p.d, remT = p.t, remStl = p.stl, remPP = p.pp, remPD = p.pd;
  let greenLeft = p.apps.green;
  let redLeft = p.apps.red;
  for (let i = 0; i < p.gp; i++) {
    const last = i === p.gp - 1;
    const pick = (rem) => last ? rem : Math.max(0, Math.round(rem / (p.gp - i)));
    const g = pick(remG), a = pick(remA), b = pick(remB), d = pick(remD), t = pick(remT), stl = pick(remStl), pp = pick(remPP);
    const pd = last ? remPD : Math.round(remPD / (p.gp - i));
    remG -= g; remA -= a; remB -= b; remD -= d; remT -= t; remStl -= stl; remPP -= pp; remPD -= pd;
    let team;
    if (greenLeft > 0 && (redLeft === 0 || (i % 2 === 0 && greenLeft >= redLeft))) { team = 'green'; greenLeft--; }
    else { team = 'red'; redLeft--; }
    const opp = team === 'green' ? 'red' : 'green';
    const won = pd >= 0;
    const teamPts = won ? 13 : Math.max(5, 13 - Math.abs(pd));
    const oppPts = won ? Math.max(4, 13 - pd) : 13;
    out.push({
      md: i + 1, team, vs: opp,
      result: won ? 'W' : 'L',
      score: `${teamPts}–${oppPts}`,
      teamPts, oppPts,
      g, a, b, d, t, stl, pp, mvp: i === 0 && p.mvps > 0,
    });
  }
  return out;
}

window.PlayerProfile = PlayerProfile;
