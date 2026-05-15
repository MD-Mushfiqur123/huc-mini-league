import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import LoginForm from './LoginForm';

export default async function LoginPage() {
  const ok = await getSession();
  if (ok) redirect('/admin/lich-tran');

  return (
    <div className="mx-auto flex min-h-screen max-w-[480px] flex-col bg-paper px-6 pt-[74px] pb-8 md:max-w-[640px]">
      <div className="mb-10 flex flex-col items-start gap-3.5">
        <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink-900 bg-green-500 shadow-[0_4px_0_var(--color-ink-900)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/turtle-logo.svg" className="h-[50px] w-[50px]" alt="" />
        </div>
        <div className="font-sans text-[10px] font-extrabold uppercase tracking-[0.18em] text-green-700">ADMIN · HAT LEAGUE</div>
      </div>

      <h1 className="m-0 font-display text-[44px] font-black italic leading-[0.95] tracking-tight text-ink-900">
        Đăng nhập<br/>để<span className="text-green-500"> ghi trận</span>.
      </h1>
      <p className="mt-3.5 font-sans text-[15px] font-medium leading-snug text-ink-500">
        Chỉ admin của league mới truy cập được.
      </p>

      <LoginForm />

      <div className="mt-auto pt-8 text-center">
        <span className="font-sans text-[11px] font-medium text-ink-500">
          HUC<span className="text-green-500">.</span>5v5 · Admin Portal
        </span>
      </div>
    </div>
  );
}
