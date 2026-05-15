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
    <div style={{ textAlign: 'center', padding: '40px 20px' }}>
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 28, color: 'var(--green-700)' }}>Ghi trận xong!</div>
      <div style={{ marginTop: 8, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 14, color: 'var(--ink-500)' }}>Bảng xếp hạng đã được cập nhật.</div>
      <button onClick={() => { setPreview(null); setSaved(false); }} style={{ marginTop: 20, all: 'unset', cursor: 'pointer', padding: '10px 18px', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, border: '2px solid var(--ink-900)', borderRadius: 10, boxShadow: '0 2px 0 var(--ink-900)', background: '#fff', color: 'var(--ink-900)' }}>Ghi trận khác</button>
    </div>
  );

  if (preview) {
    const matchInfo = openMatches.find(m => m.id === preview.match_id);
    return (
      <div>
        <div style={{ background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 10, boxShadow: '0 2px 0 var(--ink-900)', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div style={{ width: 32, height: 32, borderRadius: 6, background: 'var(--green-500)', border: '2px solid var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 9, color: '#fff' }}>CSV</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, color: 'var(--ink-900)' }}>{preview.rows.length} đĩa thủ · đã đọc</div>
            <div style={{ marginTop: 1, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)' }}>Vòng {matchInfo?.round_number} · Trận {matchInfo?.match_number}</div>
          </div>
          <AdminChip variant="green">OK</AdminChip>
        </div>

        <div style={{ background: 'var(--yellow-500)', border: '2px solid var(--ink-900)', borderRadius: 14, boxShadow: '0 4px 0 var(--ink-900)', padding: '14px 16px', marginBottom: 14 }}>
          <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-900)' }}>TỶ SỐ TRẬN · TỪ FILE</div>
          <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
            <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)' }} />
            <div style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 36, lineHeight: 1, display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span>{preview.green_score}</span>
              <span style={{ fontStyle: 'normal', fontWeight: 700, fontSize: 24, color: 'var(--ink-700)' }}>–</span>
              <span>{preview.red_score}</span>
            </div>
            <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--red-500)', border: '2px solid var(--ink-900)' }} />
          </div>
        </div>

        <div style={{ background: '#fff', border: '1px solid var(--ink-200)', borderRadius: 12, boxShadow: '0 4px 0 var(--ink-900)', overflow: 'hidden', marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) 28px 28px 28px 28px 28px 28px 28px', gap: 6, alignItems: 'center', padding: '10px 12px', background: 'var(--green-050)', borderBottom: '1px solid var(--ink-200)', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
            <div/>
            <div>Đĩa thủ</div>
            <div style={{ textAlign: 'right' }}>G</div>
            <div style={{ textAlign: 'right' }}>A</div>
            <div style={{ textAlign: 'right' }}>B</div>
            <div style={{ textAlign: 'right' }}>TA</div>
            <div style={{ textAlign: 'right' }}>D</div>
            <div style={{ textAlign: 'right' }}>STL</div>
            <div style={{ textAlign: 'right' }}>PP</div>
          </div>
          {preview.rows.map((r, i) => (
            <div key={i} style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) 28px 28px 28px 28px 28px 28px 28px', gap: 6, alignItems: 'center', padding: '9px 12px', borderBottom: i < preview.rows.length - 1 ? '1px solid var(--ink-100)' : 'none' }}>
              <span style={{ width: 12, height: 12, borderRadius: 999, background: r.team === 'green' ? 'var(--green-500)' : 'var(--red-500)', border: '1.5px solid var(--ink-900)' }} />
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12, color: 'var(--ink-900)' }}>{r.name}</span>
              {(['g','a','b','ta','d','stl','pp'] as const).map(k => (
                <div key={k} style={{ textAlign: 'right', fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums', fontWeight: 800, fontSize: 12, color: 'var(--ink-700)' }}>{r[k]}</div>
              ))}
            </div>
          ))}
        </div>

        {error && <div style={{ padding: '10px 14px', background: 'var(--red-100)', border: '1px solid var(--red-500)', borderRadius: 8, fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--red-600)', marginBottom: 12 }}>{error}</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'block', fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)', marginBottom: 8 }}>TRẬN ĐẤU</label>
        <select value={selectedMatch} onChange={e => setSelectedMatch(Number(e.target.value))} style={{ width: '100%', background: '#fff', border: '2px solid var(--ink-900)', borderRadius: 10, boxShadow: '0 2px 0 var(--ink-900)', padding: '0 14px', height: 50, fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 15, color: 'var(--ink-900)', cursor: 'pointer' }}>
          {openMatches.map(m => (
            <option key={m.id} value={m.id}>Vòng {m.round_number} · Trận {m.match_number} · {m.date}</option>
          ))}
          {openMatches.length === 0 && <option value="">Không có trận đấu nào để ghi</option>}
        </select>
      </div>

      <div
        style={{ background: '#fff', border: '2px dashed var(--ink-900)', borderRadius: 14, padding: '32px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
      >
        <div style={{ width: 56, height: 56, borderRadius: 999, background: 'var(--yellow-500)', border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        </div>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 22, lineHeight: 1, letterSpacing: '-0.02em', color: 'var(--ink-900)' }}>
          Kéo file CSV<br/>vào đây<span style={{ color: 'var(--green-500)' }}>.</span>
        </div>
        <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)' }}>hoặc</span>
        <AdminButton variant="ink" size="md" onClick={() => fileRef.current?.click()}>Chọn file từ thiết bị</AdminButton>
        <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }} onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
      </div>

      <div style={{ marginTop: 16, background: 'var(--green-050)', border: '1.5px solid var(--green-700)', borderRadius: 10, padding: '12px 14px' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 12, color: 'var(--green-700)' }}>Định dạng CSV</div>
        <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-700)', lineHeight: 1.45 }}>
          Cột: <strong>name, team, g, a, b, ta, d, stl, pp</strong><br/>
          team = <strong>green</strong> hoặc <strong>red</strong>
        </div>
      </div>

      {error && <div style={{ marginTop: 12, padding: '10px 14px', background: 'var(--red-100)', border: '1px solid var(--red-500)', borderRadius: 8, fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 13, color: 'var(--red-600)' }}>{error}</div>}
    </div>
  );
}
