'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminShell, AdminButton, AdminField } from '@/components/admin/AdminShell';

export default function NewMatchdayPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/matchdays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        round_number: Number(fd.get('round_number')),
        date: fd.get('date'),
        time: fd.get('time'),
        venue: fd.get('venue'),
        notes: fd.get('notes'),
      }),
    });
    if (res.ok) {
      setMsg('Đã lưu vòng đấu!');
      setTimeout(() => router.push('/admin/lich-tran'), 800);
    } else {
      setMsg('Lỗi khi lưu. Thử lại nhé.');
      setLoading(false);
    }
  }

  return (
    <AdminShell title="Vòng mới" back="/admin/lich-tran">
      <div className="px-4 pt-4 md:px-6">
        <div className="mb-1 font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700">THÊM VÀO LỊCH</div>
        <h2 className="m-0 mb-2 font-display text-[28px] font-black italic leading-none tracking-tight">Vòng mới<span className="text-green-500">.</span></h2>
        <p className="m-0 mb-5 font-sans text-[13px] font-medium leading-snug text-ink-500">Đặt lịch xong, mọi người có thể xem trên website.</p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <AdminField label="VÒNG SỐ" name="round_number" type="number" placeholder="5" hint="Tự gợi ý dựa trên mùa hiện tại." />
          <div className="grid gap-3" style={{ gridTemplateColumns: '1.4fr 1fr' }}>
            <AdminField label="NGÀY" name="date" placeholder="T7, 22/11" />
            <AdminField label="GIỜ" name="time" defaultValue="17:00" />
          </div>
          <AdminField label="SÂN" name="venue" defaultValue="Sân Hồ Tây" />
          <AdminField label="GHI CHÚ (tuỳ chọn)" name="notes" placeholder="VD: Mang theo nước, đến sớm 15p để bốc đội." multiline />

          {msg && <div className="rounded-lg border border-green-700 bg-green-100 px-3.5 py-2.5 font-sans text-[13px] font-bold text-green-700">{msg}</div>}

          <div className="mt-3 flex flex-col gap-2.5">
            <AdminButton fullWidth size="lg" variant="primary" type="submit" icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}>
              {loading ? 'Đang lưu…' : 'Lưu vòng đấu'}
            </AdminButton>
            <AdminButton fullWidth variant="ghost" onClick={() => router.push('/admin/lich-tran')}>Huỷ</AdminButton>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
