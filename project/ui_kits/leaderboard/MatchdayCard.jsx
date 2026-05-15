function MatchdayCard({ game, onClick }) {
  const home = HUC_TEAM(game.home);
  const away = HUC_TEAM(game.away);
  const mvp = HUC_PLAYER(game.mvp);
  const homeWon = game.hs > game.as;

  // Team display: just the colored disc. The icon alone says it all.
  const TeamFace = ({ team, dim }) => (
    <span style={{
      width: 38, height: 38, borderRadius: 999, background: team.color,
      border: '2px solid var(--ink-900)', flex: '0 0 auto',
      opacity: dim ? 0.35 : 1,
      boxShadow: dim ? 'none' : '0 2px 0 var(--ink-900)',
    }} />
  );

  return (
    <article onClick={onClick} style={{
      background: '#fff',
      border: '1px solid var(--ink-200)',
      borderRadius: 12,
      boxShadow: '0 4px 0 var(--ink-900)',
      padding: '16px 18px',
      display: 'flex', flexDirection: 'column', gap: 12,
      cursor: onClick ? 'pointer' : 'default',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Eyebrow>VÒNG {game.md} · {game.date.toUpperCase()}</Eyebrow>
        <span style={{
          fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9,
          letterSpacing: '0.14em', color: 'var(--ink-500)', textTransform: 'uppercase',
          padding: '3px 8px', border: '1.5px solid var(--ink-300)', borderRadius: 4,
        }}>KẾT THÚC</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
        <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}><TeamFace team={home} dim={!homeWon} /></div>

        <div style={{
          fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums',
          fontWeight: 900, fontStyle: 'italic', fontSize: 38,
          letterSpacing: '-0.025em', lineHeight: 1,
          display: 'flex', alignItems: 'baseline', gap: 6,
        }}>
          <span style={{ color: homeWon ? 'var(--ink-900)' : 'var(--ink-500)' }}>{game.hs}</span>
          <span style={{ color: 'var(--ink-300)', fontStyle: 'normal', fontWeight: 700, fontSize: 24 }}>–</span>
          <span style={{ color: !homeWon ? 'var(--ink-900)' : 'var(--ink-500)' }}>{game.as}</span>
        </div>

        <div style={{ flex: 1, display: 'flex' }}><TeamFace team={away} dim={homeWon} /></div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingTop: 8, borderTop: '1px dashed var(--ink-200)' }}>
        <span style={{
          padding: '3px 8px', background: 'var(--ink-900)', color: 'var(--yellow-500)',
          borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.08em',
        }}>★ MVP</span>
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--ink-900)' }}>{mvp.name}</span>
        <span style={{ color: 'var(--ink-300)' }}>·</span>
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 13, color: 'var(--ink-500)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{game.note}</span>
      </div>
    </article>
  );
}

window.MatchdayCard = MatchdayCard;
