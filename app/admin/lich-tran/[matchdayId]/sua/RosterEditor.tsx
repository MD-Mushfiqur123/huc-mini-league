'use client';

import { useState } from 'react';
import { AdminButton } from '@/components/admin/AdminShell';

type Player = { id: string; name: string; gender: 'male' | 'female'; role: string };
type Match  = { id: number; match_number: number; status: string };
type RosterBlock = { match: Match; roster: { player_id: string; team: 'green' | 'red' }[] };

export default function RosterEditor({
  matchday, rosters, allPlayers,
}: {
  matchday: { id: number; round_number: number };
  rosters: RosterBlock[];
  allPlayers: Player[];
}) {
  const [state, setState] = useState<Record<number, Record<string, 'green' | 'red' | 'off'>>>(() => {
    const init: Record<number, Record<string, 'green' | 'red' | 'off'>> = {};
    for (const { match, roster } of rosters) {
      init[match.id] = {};
      for (const p of allPlayers) init[match.id][p.id] = 'off';
      for (const r of roster) init[match.id][r.player_id] = r.team;
    }
    return init;
  });
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState('');

  function setAssignment(matchId: number, playerId: string, team: 'green' | 'red' | 'off') {
    setState(s => ({ ...s, [matchId]: { ...s[matchId], [playerId]: team } }));
  }

  async function save(matchId: number) {
    setSaving(matchId);
    setError('');
    const rows = Object.entries(state[matchId])
      .filter(([, t]) => t !== 'off')
      .map(([player_id, t]) => ({ player_id, team: t as 'green' | 'red' }));
    const res = await fetch(`/api/matches/${matchId}/roster`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows }),
    });
    if (!res.ok) setError('Không lưu được roster. Có thể trận đã hoàn tất.');
    setSaving(null);
  }

  void matchday;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {rosters.map(({ match }) => (
        <section key={match.id} style={{ background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', padding: '14px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <strong style={{ fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 14, color: 'var(--ink-900)' }}>TRẬN {match.match_number}</strong>
            <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--ink-500)' }}>{match.status === 'completed' ? 'ĐÃ KẾT THÚC — khoá roster' : 'CHỌN ĐỘI CHO TỪNG ĐĨA THỦ'}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {allPlayers.map(p => {
              const cur = state[match.id][p.id];
              return (
                <div key={p.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto auto', gap: 8, alignItems: 'center', padding: '6px 0' }}>
                  <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--ink-900)' }}>{p.name}</span>
                  <TeamButton label="GREEN" color="var(--green-500)" active={cur === 'green'} disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'green')} />
                  <TeamButton label="RED"   color="var(--red-500)"   active={cur === 'red'}   disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'red')} />
                  <TeamButton label="OFF"   color="var(--ink-100)"   active={cur === 'off'}   disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'off')} />
                </div>
              );
            })}
          </div>
          {match.status !== 'completed' && (
            <div style={{ marginTop: 12 }}>
              <AdminButton fullWidth variant="primary" onClick={() => save(match.id)}>
                {saving === match.id ? 'Đang lưu…' : `Lưu roster trận ${match.match_number}`}
              </AdminButton>
            </div>
          )}
        </section>
      ))}
      {error && <div style={{ padding: '10px 14px', background: 'var(--red-100)', border: '1px solid var(--red-500)', borderRadius: 8, color: 'var(--red-600)', fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13 }}>{error}</div>}
    </div>
  );
}

function TeamButton({ label, color, active, disabled, onClick }: { label: string; color: string; active: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        all: 'unset', cursor: disabled ? 'not-allowed' : 'pointer',
        padding: '4px 10px', borderRadius: 999,
        border: '2px solid var(--ink-900)', background: active ? color : '#fff',
        fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.12em',
        color: active && label === 'RED' ? '#fff' : 'var(--ink-900)',
        opacity: disabled ? 0.5 : 1,
      }}
    >{label}</button>
  );
}
