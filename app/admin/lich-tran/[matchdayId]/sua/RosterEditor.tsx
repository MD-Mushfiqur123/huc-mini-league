'use client';

import { useState } from 'react';
import { AdminButton } from '@/components/admin/AdminShell';
import ResetMatchButton from './ResetMatchButton';

type Player = { id: string; name: string; gender: 'male' | 'female'; role: string };
type Match  = { id: number; match_number: number; status: string };
type RosterBlock = { match: Match; roster: { player_id: string; team: 'green' | 'red' }[] };

export default function RosterEditor({
  matchday, rosters, allPlayers,
}: {
  matchday: { id: number; week_number: number; status: string };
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
  const [savedAt, setSavedAt] = useState<Record<number, number>>({});
  const [error, setError] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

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
    if (!res.ok) {
      setError('Không lưu được roster. Có thể trận đã hoàn tất.');
    } else {
      const stamp = Date.now();
      setSavedAt(s => ({ ...s, [matchId]: stamp }));
      setTimeout(() => {
        setSavedAt(s => (s[matchId] === stamp ? { ...s, [matchId]: 0 } : s));
      }, 2000);
    }
    setSaving(null);
  }

  void matchday;

  return (
    <div className="flex flex-col gap-4">
      {rosters.length > 1 && (
        <div className="flex gap-2 lg:hidden">
          {rosters.map(({ match }, i) => (
            <button
              key={match.id}
              type="button"
              onClick={() => setActiveIdx(i)}
              className={`flex-1 cursor-pointer rounded-xl border-2 border-ink-900 px-3 py-2.5 font-sans text-[12px] font-black tracking-wider ${activeIdx === i ? 'bg-ink-900 text-white' : 'bg-white text-ink-900'}`}
            >
              TRẬN {match.match_number}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-5 lg:flex-row lg:gap-4">
        {rosters.map(({ match }, i) => (
          <section
            key={match.id}
            className={`rounded-2xl border-2 border-ink-900 bg-white p-4 shadow-[0_4px_0_var(--color-ink-900)] lg:flex-1 lg:p-4 ${i === activeIdx ? '' : 'hidden lg:block'}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <strong className="font-sans text-sm font-black text-ink-900">TRẬN {match.match_number}</strong>
              <span className="font-sans text-[11px] font-bold text-ink-500">{match.status === 'completed' ? 'ĐÃ KẾT THÚC — khoá roster' : 'CHỌN ĐỘI CHO TỪNG ĐĨA THỦ'}</span>
            </div>
            <div className="flex flex-col gap-1.5">
              {allPlayers.map(p => {
                const cur = state[match.id][p.id];
                return (
                  <div key={p.id} className="grid items-center gap-2 py-1.5" style={{ gridTemplateColumns: '1fr auto auto auto' }}>
                    <span className="font-sans text-[13px] font-bold text-ink-900">{p.name}</span>
                    <TeamButton label="TURTLE" tone="green" active={cur === 'green'} disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'green')} />
                    <TeamButton label="DRAGON" tone="red"   active={cur === 'red'}   disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'red')} />
                    <TeamButton label="OFF"    tone="off"   active={cur === 'off'}   disabled={match.status === 'completed'} onClick={() => setAssignment(match.id, p.id, 'off')} />
                  </div>
                );
              })}
            </div>
            {match.status !== 'completed' && (() => {
              const justSaved = savedAt[match.id] > 0;
              const label = justSaved
                ? 'Đã lưu'
                : saving === match.id
                  ? 'Đang lưu…'
                  : `Lưu roster trận ${match.match_number}`;
              return (
                <div className="mt-3">
                  <AdminButton
                    fullWidth
                    variant="primary"
                    disabled={saving === match.id}
                    onClick={() => save(match.id)}
                    icon={justSaved ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    ) : undefined}
                  >
                    {label}
                  </AdminButton>
                </div>
              );
            })()}
            {matchday.status === 'upcoming' && (
              <div className="mt-3 border-t-2 border-dashed border-ink-200 pt-3">
                <ResetMatchButton
                  matchId={match.id}
                  weekNumber={matchday.week_number}
                  matchNumber={match.match_number}
                />
              </div>
            )}
          </section>
        ))}
      </div>

      {error && <div className="rounded-lg border border-red-500 bg-red-100 px-3.5 py-2.5 font-sans text-[13px] font-bold text-red-600">{error}</div>}
    </div>
  );
}

function TeamButton({ label, tone, active, disabled, onClick }: { label: string; tone: 'green' | 'red' | 'off'; active: boolean; disabled: boolean; onClick: () => void }) {
  const activeBg = tone === 'green' ? 'bg-green-500' : tone === 'red' ? 'bg-red-500' : 'bg-ink-100';
  const activeText = tone === 'red' && active ? 'text-white' : 'text-ink-900';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`min-h-[44px] min-w-[44px] cursor-pointer rounded-full border-2 border-ink-900 px-3 py-1 font-sans text-[10px] font-black tracking-wider ${active ? `${activeBg} ${activeText}` : 'bg-white text-ink-900'} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}
    >{label}</button>
  );
}
