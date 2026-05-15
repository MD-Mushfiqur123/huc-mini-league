import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import LoginForm from './LoginForm';

export default async function LoginPage() {
  const ok = await getSession();
  if (ok) redirect('/admin/lich-tran');

  return (
    <div style={{ minHeight: '100vh', background: 'var(--paper)', maxWidth: 480, margin: '0 auto', padding: '74px 24px 32px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 14, marginBottom: 40 }}>
        <div style={{ width: 64, height: 64, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)', boxShadow: '0 4px 0 var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img src="/assets/turtle-logo.svg" style={{ width: 50, height: 50 }} alt="" />
        </div>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--green-700)' }}>ADMIN · HAT LEAGUE</div>
      </div>

      <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 44, lineHeight: 0.95, letterSpacing: '-0.03em', color: 'var(--ink-900)' }}>
        Đăng nhập<br/>để<span style={{ color: 'var(--green-500)' }}> ghi trận</span>.
      </h1>
      <p style={{ margin: '14px 0 0 0', fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 15, color: 'var(--ink-500)', lineHeight: 1.45 }}>
        Chỉ admin của league mới truy cập được.
      </p>

      <LoginForm />

      <div style={{ marginTop: 'auto', paddingTop: 32, textAlign: 'center' }}>
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)' }}>
          HUC<span style={{ color: 'var(--green-500)' }}>.</span>5v5 · Admin Portal
        </span>
      </div>
    </div>
  );
}
