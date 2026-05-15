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
      <div style={{ padding: '18px 18px 0' }}>
        <div style={{ marginBottom: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>THÊM VÀO LỊCH</div>
        <h2 style={{ margin: '4px 0 8px 0', fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 28, lineHeight: 1, letterSpacing: '-0.025em' }}>Vòng mới<span style={{ color: 'var(--green-500)' }}>.</span></h2>
        <p style={{ margin: '0 0 22px 0', fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 13, color: 'var(--ink-500)', lineHeight: 1.45 }}>Đặt lịch xong, mọi người có thể xem trên website.</p>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <AdminField label="VÒNG SỐ" name="round_number" type="number" placeholder="5" hint="Tự gợi ý dựa trên mùa hiện tại." />
          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
            <AdminField label="NGÀY" name="date" placeholder="T7, 22/11" />
            <AdminField label="GIỜ" name="time" defaultValue="17:00" />
          </div>
          <AdminField label="SÂN" name="venue" defaultValue="Sân Hồ Tây" />
          <AdminField label="GHI CHÚ (tuỳ chọn)" name="notes" placeholder="VD: Mang theo nước, đến sớm 15p để bốc đội." multiline />

          {msg && <div style={{ padding: '10px 14px', background: 'var(--green-100)', border: '1px solid var(--green-700)', borderRadius: 8, fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--green-700)' }}>{msg}</div>}

          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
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
