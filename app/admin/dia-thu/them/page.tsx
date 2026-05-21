'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AdminButton, AdminField } from '@/components/admin/AdminShell';
import { useDiaThuRail } from '../DiaThuRail';
import type { Player } from '@/lib/db';

function slugifyName(name: string): string {
  return name.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function AddPlayerPage() {
  const router = useRouter();
  const { addOptimistic, startTransition, isPending } = useDiaThuRail();
  const [role, setRole] = useState('HANDLER');
  const [gender, setGender] = useState<'male'|'female'>('male');
  const [msg, setMsg] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMsg(null);
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') ?? '').trim();
    if (!name) {
      setMsg({ text: 'Cần nhập tên.', tone: 'error' });
      return;
    }
    const number = fd.get('number') ? Number(fd.get('number')) : null;

    const optimisticPlayer: Player = {
      id: `optimistic-${slugifyName(name)}-${Date.now()}`,
      name,
      number,
      role,
      gender,
    };

    startTransition(async () => {
      addOptimistic(optimisticPlayer);
      const res = await fetch('/api/players', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, number, role, gender }),
      });
      if (res.ok) {
        setMsg({ text: 'Đã thêm đĩa thủ!', tone: 'success' });
        router.push('/admin/dia-thu');
        router.refresh();
      } else {
        const body = await res.json().catch(() => null) as { error?: string } | null;
        setMsg({ text: body?.error ?? 'Lỗi khi lưu. Thử lại nhé.', tone: 'error' });
      }
    });
  }

  const ROLES = ['HANDLER', 'CUTTER'];

  return (
    <div className="px-4 pt-4 lg:px-6">
      <Link href="/admin/dia-thu" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Đĩa thủ
      </Link>
      <div>
        <h2 className="m-0 mb-4 font-display text-[28px] font-black italic leading-none tracking-tight">Thêm đĩa thủ<span className="text-green-500">.</span></h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <AdminField label="HỌ VÀ TÊN" name="name" placeholder="VD: Phúc Lương" hint="Giữ dấu tiếng Việt." />
          <div className="grid gap-3" style={{ gridTemplateColumns: '1fr 1.4fr' }}>
            <AdminField label="SỐ ÁO" name="number" type="number" placeholder="23" />
            <div className="flex flex-col gap-2">
              <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">VỊ TRÍ</label>
              <div className="grid grid-cols-2 gap-1 rounded-xl border-2 border-ink-900 bg-white p-1 shadow-[0_2px_0_var(--color-ink-900)]">
                {ROLES.map(r => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`cursor-pointer rounded-md px-1 py-2 text-center font-sans text-[11px] font-extrabold ${role === r ? 'border-2 border-ink-900 bg-green-500 text-white' : 'border-2 border-transparent bg-transparent text-ink-700'}`}
                  >{r}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">GIỚI TÍNH</label>
            <div className="grid grid-cols-2 gap-1 rounded-xl border-2 border-ink-900 bg-white p-1 shadow-[0_2px_0_var(--color-ink-900)]">
              {(['male','female'] as const).map(g => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`cursor-pointer rounded-md px-1 py-2 text-center font-sans text-[11px] font-extrabold ${gender === g ? 'border-2 border-ink-900 bg-green-500 text-white' : 'border-2 border-transparent bg-transparent text-ink-700'}`}
                >
                  {g === 'male' ? 'NAM' : 'NỮ'}
                </button>
              ))}
            </div>
          </div>

          {msg && (
            <div className={`rounded-lg border px-3.5 py-2.5 font-sans text-[13px] font-bold ${
              msg.tone === 'success'
                ? 'border-green-700 bg-green-100 text-green-700'
                : 'border-red-700 bg-red-100 text-red-700'
            }`}>{msg.text}</div>
          )}

          <div className="mt-3 flex flex-col gap-2.5">
            <AdminButton fullWidth size="lg" variant="primary" type="submit" icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>}>
              {isPending ? 'Đang lưu…' : 'Thêm vào roster'}
            </AdminButton>
            <AdminButton fullWidth variant="ghost" onClick={() => router.push('/admin/dia-thu')}>Huỷ</AdminButton>
          </div>
        </form>
      </div>
    </div>
  );
}
