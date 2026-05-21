import { notFound, redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { getPlayer, upsertPlayer, DuplicatePlayerNameError } from '@/lib/db';
import { SectionHead, AdminButton, AdminField } from '@/components/admin/AdminShell';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function EditPlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ err?: string; taken?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { err, taken } = await searchParams;
  const player = getPlayer(id);
  if (!player) notFound();

  async function save(formData: FormData) {
    'use server';
    await requireAdmin();
    const name = String(formData.get('name') ?? '').trim();
    const role = String(formData.get('role') ?? 'HANDLER').trim();
    const numberRaw = formData.get('number');
    const number = numberRaw ? Number(numberRaw) : null;
    const gender = formData.get('gender') === 'female' ? 'female' : 'male';
    if (!name) return;
    try {
      upsertPlayer({ id, name, gender, role, number });
    } catch (e) {
      if (e instanceof DuplicatePlayerNameError) {
        redirect(`/admin/dia-thu/${id}/sua?err=name-taken&taken=${encodeURIComponent(name)}`);
      }
      throw e;
    }
    redirect(`/admin/dia-thu/${id}/sua`);
  }

  return (
    <div className="px-4 pt-5 lg:px-6">
      <Link href="/admin/dia-thu" className="mb-3 inline-flex items-center gap-1.5 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-500 no-underline lg:hidden">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        Đĩa thủ
      </Link>
      <SectionHead eyebrow={player.gender === 'female' ? 'NỮ' : 'NAM'} title={player.name} />

      {err === 'name-taken' && (
        <div className="mt-3 rounded-lg border border-red-700 bg-red-100 px-3.5 py-2.5 font-sans text-[13px] font-bold text-red-700">
          Tên &ldquo;{taken ?? ''}&rdquo; đã tồn tại. Chọn tên khác.
        </div>
      )}

      <form action={save} className="mt-4 flex max-w-xl flex-col gap-4">
        <AdminField label="TÊN" name="name" defaultValue={player.name} />
        <div className="grid grid-cols-2 gap-3">
          <AdminField label="SỐ ÁO" name="number" type="number" defaultValue={player.number?.toString()} placeholder="—" />
          <AdminField label="VAI TRÒ" name="role" defaultValue={player.role} placeholder="HANDLER / CUTTER" />
        </div>
        <div className="flex flex-col gap-2">
          <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">GIỚI TÍNH</label>
          <div className="flex gap-2">
            <label className="flex cursor-pointer items-center gap-2 rounded-full border-2 border-ink-900 bg-white px-3.5 py-2 font-sans text-[12px] font-extrabold shadow-[0_2px_0_var(--color-ink-900)] has-[:checked]:bg-green-500 has-[:checked]:text-white">
              <input type="radio" name="gender" value="male" defaultChecked={player.gender === 'male'} className="sr-only" />
              NAM
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-full border-2 border-ink-900 bg-white px-3.5 py-2 font-sans text-[12px] font-extrabold shadow-[0_2px_0_var(--color-ink-900)] has-[:checked]:bg-green-500 has-[:checked]:text-white">
              <input type="radio" name="gender" value="female" defaultChecked={player.gender === 'female'} className="sr-only" />
              NỮ
            </label>
          </div>
        </div>
        <div className="mt-3 flex gap-2.5">
          <AdminButton type="submit" variant="primary" size="lg">Lưu</AdminButton>
          <Link href="/admin/dia-thu" className="no-underline">
            <AdminButton variant="ghost" size="lg">Huỷ</AdminButton>
          </Link>
        </div>
      </form>
    </div>
  );
}
