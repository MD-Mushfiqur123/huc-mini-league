'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AdminButton } from '@/components/admin/AdminShell';
import type { Season } from '@/lib/db';

export default function SeasonDraftForm({ season }: { season: Season }) {
  const router = useRouter();
  const [totalWeeks, setTotalWeeks] = useState(String(season.total_weeks));
  const [gamesPerWeek, setGamesPerWeek] = useState(String(season.games_per_week));
  const [plannedDate, setPlannedDate] = useState(season.planned_start_date ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    const res = await fetch(`/api/seasons/${season.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        total_weeks: Number(totalWeeks),
        games_per_week: Number(gamesPerWeek),
        planned_start_date: plannedDate.trim() || null,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Save failed' }));
      setError(data.error ?? 'Save failed');
      setSaving(false);
      return;
    }
    setSaved(true);
    setSaving(false);
    router.refresh();
  }

  const inputClass = 'w-full rounded-lg border-2 border-ink-900 bg-white px-3 py-2 font-num text-base font-bold shadow-[0_2px_0_var(--color-ink-900)] focus:outline-none focus:ring-2 focus:ring-green-500';
  const labelClass = 'mb-1 block font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500';

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="total_weeks">Số tuần</label>
        <input id="total_weeks" type="number" min={1} required value={totalWeeks}
          onChange={e => setTotalWeeks(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="games_per_week">Số trận / tuần</label>
        <input id="games_per_week" type="number" min={1} required value={gamesPerWeek}
          onChange={e => setGamesPerWeek(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="planned_start_date">Ngày bắt đầu dự kiến (DD/MM/YYYY)</label>
        <input id="planned_start_date" type="text" placeholder="28/10/2026" value={plannedDate}
          onChange={e => setPlannedDate(e.target.value)} className={inputClass} />
      </div>
      {error && <div className="font-sans text-xs font-bold text-red-600">{error}</div>}
      {saved && !error && <div className="font-sans text-xs font-bold text-green-700">Đã lưu</div>}
      <AdminButton variant="primary" size="sm" disabled={saving}>
        {saving ? 'Đang lưu…' : 'Lưu'}
      </AdminButton>
    </form>
  );
}
