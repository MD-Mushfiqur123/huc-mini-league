'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AdminShell, AdminButton, AdminField } from '@/components/admin/AdminShell';

export default function AddPlayerPage() {
  const router = useRouter();
  const [role, setRole] = useState('HANDLER');
  const [gender, setGender] = useState<'male'|'female'>('male');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch('/api/players', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: fd.get('name'), number: fd.get('number') ? Number(fd.get('number')) : null, role, gender }),
    });
    if (res.ok) {
      setMsg('Đã thêm đĩa thủ!');
      setTimeout(() => router.push('/admin/dia-thu'), 800);
    } else {
      setMsg('Lỗi khi lưu. Thử lại nhé.');
      setLoading(false);
    }
  }

  const ROLES = ['HANDLER', 'CUTTER'];

  return (
    <AdminShell title="Thêm đĩa thủ" back="/admin/dia-thu">
      <div style={{ padding: '18px 18px 0' }}>
        <h2 style={{ margin: '4px 0 18px 0', fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 28, lineHeight: 1, letterSpacing: '-0.025em' }}>Thêm đĩa thủ<span style={{ color: 'var(--green-500)' }}>.</span></h2>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <AdminField label="HỌ VÀ TÊN" name="name" placeholder="VD: Phúc Lương" hint="Giữ dấu tiếng Việt." />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 12 }}>
            <AdminField label="SỐ ÁO" name="number" type="number" placeholder="23" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>VỊ TRÍ</label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 10, boxShadow: '0 2px 0 var(--ink-900)', padding: 4, gap: 4 }}>
                {ROLES.map(r => (
                  <button key={r} type="button" onClick={() => setRole(r)} style={{ all: 'unset', cursor: 'pointer', textAlign: 'center', padding: '8px 4px', background: role === r ? 'var(--green-500)' : 'transparent', color: role === r ? '#fff' : 'var(--ink-700)', border: '2px solid ' + (role === r ? 'var(--ink-900)' : 'transparent'), borderRadius: 6, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11 }}>{r}</button>
                ))}
              </div>
            </div>
          </div>

          {/* gender */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>GIỚI TÍNH</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 10, boxShadow: '0 2px 0 var(--ink-900)', padding: 4, gap: 4 }}>
              {(['male','female'] as const).map(g => (
                <button key={g} type="button" onClick={() => setGender(g)} style={{ all: 'unset', cursor: 'pointer', textAlign: 'center', padding: '8px 4px', background: gender === g ? 'var(--green-500)' : 'transparent', color: gender === g ? '#fff' : 'var(--ink-700)', border: '2px solid ' + (gender === g ? 'var(--ink-900)' : 'transparent'), borderRadius: 6, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11 }}>
                  {g === 'male' ? 'NAM' : 'NỮ'}
                </button>
              ))}
            </div>
          </div>

          {msg && <div style={{ padding: '10px 14px', background: 'var(--green-100)', border: '1px solid var(--green-700)', borderRadius: 8, fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--green-700)' }}>{msg}</div>}

          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <AdminButton fullWidth size="lg" variant="primary" type="submit" icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>}>
              {loading ? 'Đang lưu…' : 'Thêm vào roster'}
            </AdminButton>
            <AdminButton fullWidth variant="ghost" onClick={() => router.push('/admin/dia-thu')}>Huỷ</AdminButton>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
