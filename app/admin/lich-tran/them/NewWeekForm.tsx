'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AdminButton, AdminField } from '@/components/admin/AdminShell';
import { DatePicker } from '@/components/admin/DatePicker';
import { TimePicker } from '@/components/admin/TimePicker';
import { VenuePicker } from '@/components/admin/VenuePicker';

type Props = {
  nextWeekNumber: number;
  isGapFill: boolean;
};

export function NewWeekForm({ nextWeekNumber, isGapFill }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/matchdays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: fd.get('date'),
        time: fd.get('time'),
        venue: fd.get('venue'),
        notes: fd.get('notes'),
      }),
    });
    if (res.ok) {
      setMsg({ text: 'Đã lưu tuần đấu!', tone: 'success' });
      setTimeout(() => {
        router.push('/admin/lich-tran');
        router.refresh();
      }, 800);
    } else {
      const data = await res.json().catch(() => null);
      setMsg({ text: data?.error ?? 'Lỗi khi lưu. Thử lại nhé.', tone: 'error' });
      setLoading(false);
    }
  }

  const heading = isGapFill ? `Tuần ${nextWeekNumber} (lấp slot)` : `Tuần ${nextWeekNumber}`;

  return (
    <div className="px-4 pt-4 lg:px-6">
      <Link href="/admin/lich-tran" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Lịch trận
      </Link>
      <div>
        <div className="mb-1 font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700">THÊM VÀO LỊCH</div>
        <h2 className="m-0 mb-2 font-display text-[28px] font-black italic leading-none tracking-tight">{heading}<span className="text-green-500">.</span></h2>
        <p className="m-0 mb-5 font-sans text-[13px] font-medium leading-snug text-ink-500">Đặt lịch xong, mọi người có thể xem trên website.</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DatePicker name="date" />
          <TimePicker name="time" defaultValue="17:00" />
          <VenuePicker name="venue" />
          <AdminField label="GHI CHÚ (tuỳ chọn)" name="notes" placeholder="VD: Mang theo nước, đến sớm 15p để bốc đội." multiline />

          {msg && (
            <div className={`rounded-lg border px-3.5 py-2.5 font-sans text-[13px] font-bold ${
              msg.tone === 'success'
                ? 'border-green-700 bg-green-100 text-green-700'
                : 'border-red-700 bg-red-100 text-red-700'
            }`}>{msg.text}</div>
          )}

          <div className="mt-3 flex flex-col gap-2.5">
            <AdminButton fullWidth size="lg" variant="primary" type="submit" icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}>
              {loading ? 'Đang lưu…' : 'Lưu tuần đấu'}
            </AdminButton>
            <AdminButton fullWidth variant="ghost" onClick={() => router.push('/admin/lich-tran')}>Huỷ</AdminButton>
          </div>
        </form>
      </div>
    </div>
  );
}
