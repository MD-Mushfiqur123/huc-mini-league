'use client';

import { useState, useRef } from 'react';
import { AdminButton, AdminChip } from '@/components/admin/AdminShell';

type OpenMatch = { id: number; match_number: number; round_number: number; date: string };
type ParsedRow = { name: string; team: 'green' | 'red'; g: number; a: number; b: number; ta: number; d: number; stl: number; pp: number };
type Preview = { match_id: number; green_score: number; red_score: number; rows: ParsedRow[] };

export default function UploadForm({ openMatches }: { openMatches: OpenMatch[] }) {
  const [selectedMatch, setSelectedMatch] = useState<number | ''>(openMatches[0]?.id ?? '');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (!selectedMatch) { setError('Chọn trận đấu trước.'); return; }
    setError('');
    const text = await file.text();
    const res = await fetch('/api/upload/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ csv: text, match_id: selectedMatch }),
    });
    if (!res.ok) { setError('Không đọc được file. Kiểm tra định dạng CSV.'); return; }
    setPreview(await res.json());
  }

  async function handleSave() {
    if (!preview) return;
    setSaving(true);
    const res = await fetch('/api/upload/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preview),
    });
    if (res.ok) setSaved(true);
    else { setError('Lỗi khi lưu kết quả.'); setSaving(false); }
  }

  if (saved) return (
    <div className="px-5 py-10 text-center">
      <div className="font-display text-2xl font-black italic text-green-700">Ghi trận xong!</div>
      <div className="mt-2 font-sans text-sm font-medium text-ink-500">Bảng xếp hạng đã được cập nhật.</div>
      <button onClick={() => { setPreview(null); setSaved(false); }} className="mt-5 cursor-pointer rounded-xl border-2 border-ink-900 bg-white px-4 py-2.5 font-sans text-[13px] font-extrabold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]" style={{ all: 'unset' }}>Ghi trận khác</button>
    </div>
  );

  if (preview) {
    const matchInfo = openMatches.find(m => m.id === preview.match_id);
    return (
      <div>
        <div className="mb-3.5 flex items-center gap-2.5 rounded-xl border-2 border-ink-900 bg-white p-3 shadow-[0_2px_0_var(--color-ink-900)]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-2 border-ink-900 bg-green-500 font-sans text-[9px] font-black text-white">CSV</div>
          <div className="min-w-0 flex-1">
            <div className="font-sans text-[13px] font-extrabold text-ink-900">{preview.rows.length} đĩa thủ · đã đọc</div>
            <div className="font-sans text-[11px] font-medium text-ink-500">Vòng {matchInfo?.round_number} · Trận {matchInfo?.match_number}</div>
          </div>
          <AdminChip variant="green">OK</AdminChip>
        </div>

        <div className="mb-3.5 rounded-2xl border-2 border-ink-900 bg-yellow-500 p-4 shadow-[0_4px_0_var(--color-ink-900)]">
          <div className="font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-900">TỶ SỐ TRẬN · TỪ FILE</div>
          <div className="mt-1.5 flex items-center justify-between gap-3.5">
            <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-green-500" />
            <div className="flex items-baseline gap-2 font-num text-4xl font-black italic leading-none">
              <span>{preview.green_score}</span>
              <span className="text-2xl font-bold not-italic text-ink-700">–</span>
              <span>{preview.red_score}</span>
            </div>
            <span className="h-[22px] w-[22px] rounded-full border-2 border-ink-900 bg-red-500" />
          </div>
        </div>

        <div className="mb-4 overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[0_4px_0_var(--color-ink-900)]">
          <div className="overflow-x-auto">
            <div className="min-w-[460px]">
              <div className="grid items-center gap-1.5 border-b border-ink-200 bg-green-050 px-3 py-2.5 font-sans text-[9px] font-extrabold uppercase tracking-wider text-ink-500" style={{ gridTemplateColumns: '20px minmax(0,1fr) 28px 28px 28px 28px 28px 28px 28px' }}>
                <div/>
                <div>Đĩa thủ</div>
                <div className="text-right">G</div>
                <div className="text-right">A</div>
                <div className="text-right">B</div>
                <div className="text-right">TA</div>
                <div className="text-right">D</div>
                <div className="text-right">STL</div>
                <div className="text-right">PP</div>
              </div>
              {preview.rows.map((r, i) => (
                <div key={i} className={`grid items-center gap-1.5 px-3 py-2 ${i < preview.rows.length - 1 ? 'border-b border-ink-100' : ''}`} style={{ gridTemplateColumns: '20px minmax(0,1fr) 28px 28px 28px 28px 28px 28px 28px' }}>
                  <span className={`h-3 w-3 rounded-full border-[1.5px] border-ink-900 ${r.team === 'green' ? 'bg-green-500' : 'bg-red-500'}`} />
                  <span className="font-sans text-xs font-bold text-ink-900">{r.name}</span>
                  {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
                    <div key={k} className="text-right font-num text-xs font-extrabold tabular-nums text-ink-700">{r[k]}</div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        {error && <div className="mb-3 rounded-lg border border-red-500 bg-red-100 px-3.5 py-2.5 font-sans text-[13px] font-bold text-red-600">{error}</div>}

        <div className="flex flex-col gap-2.5">
          <AdminButton fullWidth size="lg" variant="primary" onClick={handleSave}>
            {saving ? 'Đang lưu…' : `Xác nhận · Lưu trận`}
          </AdminButton>
          <AdminButton fullWidth variant="ghost" onClick={() => setPreview(null)}>Chọn file khác</AdminButton>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4">
        <label className="mb-2 block font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">TRẬN ĐẤU</label>
        <select
          value={selectedMatch}
          onChange={e => setSelectedMatch(Number(e.target.value))}
          className="h-[50px] w-full cursor-pointer rounded-xl border-2 border-ink-900 bg-white px-3.5 font-sans text-[15px] font-semibold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
        >
          {openMatches.map(m => (
            <option key={m.id} value={m.id}>Vòng {m.round_number} · Trận {m.match_number} · {m.date}</option>
          ))}
          {openMatches.length === 0 && <option value="">Không có trận đấu nào để ghi</option>}
        </select>
      </div>

      <div
        className="flex flex-col items-center gap-3.5 rounded-2xl border-2 border-dashed border-ink-900 bg-white p-8 text-center"
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink-900 bg-yellow-500 shadow-[0_2px_0_var(--color-ink-900)]">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </div>
        <div className="font-display text-xl font-black italic leading-none tracking-tight text-ink-900">
          Kéo file CSV<br/>vào đây<span className="text-green-500">.</span>
        </div>
        <span className="font-sans text-xs font-medium text-ink-500">hoặc</span>
        <AdminButton variant="ink" size="md" onClick={() => fileRef.current?.click()}>Chọn file từ thiết bị</AdminButton>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
      </div>

      <div className="mt-4 rounded-xl border-[1.5px] border-green-700 bg-green-050 p-3.5">
        <div className="font-sans text-xs font-extrabold text-green-700">Định dạng CSV</div>
        <div className="mt-1 font-sans text-xs font-medium leading-snug text-ink-700">
          Cột: <strong>name, team, g, a, b, ta, d, stl, pp</strong><br/>
          team = <strong>green</strong> hoặc <strong>red</strong>
        </div>
      </div>

      {error && <div className="mt-3 rounded-lg border border-red-500 bg-red-100 px-3.5 py-2.5 font-sans text-[13px] font-bold text-red-600">{error}</div>}
    </div>
  );
}
