'use client';

import { useEffect, useState } from 'react';

type InitialProps = {
  matchId: number;
  roundNumber: number;
  matchNumber: number;
  date: string;
  greenScore: number;
  redScore: number;
  status: string;
  roster: Array<{ player_id: string; name: string; team: 'green' | 'red' }>;
  points: Array<unknown>;
};

export default function Tracker({ initial }: { initial: InitialProps }) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);
  if (!hydrated) return null;

  return (
    <div className="px-4 py-5">
      <div className="font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500">
        Roster: {initial.roster.length} đĩa thủ · Đã ghi: {initial.points.length} điểm
      </div>
    </div>
  );
}
