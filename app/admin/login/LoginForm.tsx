'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginForm() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
    if (res.ok) {
      router.push('/admin/lich-tran');
    } else {
      setError('Sai mật khẩu. Thử lại nhé.');
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">MẬT KHẨU ADMIN</label>
        <div className="flex h-[50px] items-center rounded-xl border-2 border-ink-900 bg-white px-3.5 shadow-[0_2px_0_var(--color-ink-900)]">
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            autoFocus
            className="flex-1 font-sans text-[15px] font-medium text-ink-900 outline-none"
            style={{ all: 'unset' }}
          />
        </div>
        {error && <span className="font-sans text-xs font-semibold text-red-600">{error}</span>}
      </div>

      <button
        type="submit"
        disabled={loading}
        className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-ink-900 bg-green-500 px-5 py-3.5 font-sans text-[15px] font-extrabold text-white shadow-[0_2px_0_var(--color-ink-900)] ${loading ? 'opacity-70' : ''}`}
        style={{ all: 'unset' }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
        {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </button>
    </form>
  );
}
