// HUC Admin — all screens. Each is a standalone presentational component.

// ─────────────────────────────────────────────────────────────
// 01 · LOGIN
// ─────────────────────────────────────────────────────────────
function ScreenLogin() {
  return (
    <AdminScreen noBottomNav topBar={null}>
      <div style={{
        height: '100%', minHeight: 760,
        padding: '74px 24px 32px',
        display: 'flex', flexDirection: 'column',
        background: 'var(--paper)',
      }}>
        {/* mark */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 14, marginBottom: 40 }}>
          <div style={{
            width: 64, height: 64, borderRadius: 999,
            background: 'var(--green-500)',
            border: '2px solid var(--ink-900)',
            boxShadow: '0 4px 0 var(--ink-900)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <img src="../../assets/turtle-logo.svg" style={{ width: 50, height: 50 }} alt="" />
          </div>
          <div style={{
            fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10,
            letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--green-700)',
          }}>ADMIN · HAT LEAGUE</div>
        </div>

        <h1 style={{
          margin: 0,
          fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
          fontSize: 44, lineHeight: 0.95, letterSpacing: '-0.03em',
          color: 'var(--ink-900)',
        }}>Đăng nhập<br/>để<span style={{ color: 'var(--green-500)' }}> ghi trận</span>.</h1>
        <p style={{
          margin: '14px 0 0 0',
          fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 15,
          color: 'var(--ink-500)', lineHeight: 1.45,
        }}>Chỉ admin của league mới truy cập được. Hỏi anh Hùng nếu bạn không có quyền.</p>

        <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <AdminField label="EMAIL" value="quang@huc.vn" placeholder="email@huc.vn" />
          <AdminField label="MẬT KHẨU" placeholder="••••••••" />
        </div>

        <div style={{ marginTop: 28, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <AdminButton fullWidth size="lg" variant="primary"
            icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>}>
            Đăng nhập
          </AdminButton>
          <AdminButton fullWidth variant="ghost">
            Gửi link đăng nhập qua email →
          </AdminButton>
        </div>

        <div style={{ marginTop: 'auto', paddingTop: 32, textAlign: 'center' }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)' }}>
            HUC<span style={{ color: 'var(--green-500)' }}>.</span>5v5 · Mùa 3 · v2.4
          </span>
        </div>
      </div>
    </AdminScreen>
  );
}

// ─────────────────────────────────────────────────────────────
// 02 · SCHEDULE LIST
// ─────────────────────────────────────────────────────────────
function ScreenSchedule() {
  return (
    <AdminScreen
      activeTab="schedule"
      topBar={<AdminTopBar
        action={<button style={{
          all: 'unset', cursor: 'pointer',
          width: 38, height: 38, borderRadius: 999,
          background: 'var(--ink-900)', color: 'var(--yellow-500)',
          border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
        </button>}
      />}
    >
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow="MÙA 3 · 4/8 VÒNG" title="Lịch trận" />

        {/* upcoming — hero card */}
        <div style={{
          background: 'var(--green-500)',
          border: '2px solid var(--ink-900)', borderRadius: 14,
          boxShadow: '0 4px 0 var(--ink-900)',
          padding: '16px 18px',
          color: '#fff',
          marginBottom: 14,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-900)' }}>SẮP TỚI</div>
              <div style={{ marginTop: 6, fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 30, lineHeight: 1, letterSpacing: '-0.03em' }}>Vòng 5</div>
            </div>
            <AdminChip variant="paper">CHỈNH SỬA</AdminChip>
          </div>
          <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignItems: 'baseline' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>NGÀY</div>
              <div style={{ marginTop: 4, fontFamily: 'var(--font-num)', fontWeight: 800, fontStyle: 'italic', fontSize: 22, lineHeight: 1, color: '#fff' }}>T7 · 22/11</div>
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>GIỜ</div>
              <div style={{ marginTop: 4, fontFamily: 'var(--font-num)', fontWeight: 800, fontStyle: 'italic', fontSize: 22, lineHeight: 1, color: '#fff' }}>17:00</div>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.7)' }}>SÂN</div>
              <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 15 }}>Sân Hồ Tây</div>
            </div>
          </div>
        </div>

        {/* past */}
        <div style={{ marginTop: 18, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>ĐÃ DIỄN RA</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--ink-500)' }}>4 vòng</span>
        </div>

        {[
          { md: 4, date: 'T7 · 18/11', score: '13–8',  done: true },
          { md: 3, date: 'T7 · 11/11', score: '13–11', done: true },
          { md: 2, date: 'T7 · 04/11', score: '13–10', done: true },
          { md: 1, date: 'T7 · 28/10', score: '13–5',  done: true },
        ].map(m => (
          <div key={m.md} style={{
            background: '#fff',
            border: '1px solid var(--ink-200)', borderRadius: 12,
            boxShadow: '0 2px 0 var(--ink-900)',
            padding: '12px 14px',
            display: 'flex', alignItems: 'center', gap: 12,
            marginBottom: 10,
          }}>
            <div style={{
              width: 40, height: 40, borderRadius: 8,
              background: 'var(--green-050)', border: '1.5px solid var(--ink-200)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              flex: '0 0 auto',
            }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 7, letterSpacing: '0.12em', color: 'var(--ink-500)' }}>VÒNG</span>
              <span style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 18, lineHeight: 1, color: 'var(--ink-900)' }}>{m.md}</span>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 14, color: 'var(--ink-900)' }}>{m.date}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--green-500)', border: '1.5px solid var(--ink-900)' }} />
                <span style={{ fontFamily: 'var(--font-num)', fontWeight: 800, fontStyle: 'italic', fontSize: 13, color: 'var(--ink-700)' }}>{m.score}</span>
                <span style={{ width: 8, height: 8, borderRadius: 999, background: 'var(--red-500)', border: '1.5px solid var(--ink-900)' }} />
              </div>
            </div>
            <span style={{
              padding: '3px 8px',
              background: 'var(--green-100)', color: 'var(--green-700)',
              border: '1.5px solid var(--green-700)', borderRadius: 999,
              fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 9,
              letterSpacing: '0.08em', textTransform: 'uppercase',
            }}>ĐÃ GHI</span>
          </div>
        ))}
      </div>
    </AdminScreen>
  );
}

// ─────────────────────────────────────────────────────────────
// 03 · CREATE / EDIT MATCHDAY
// ─────────────────────────────────────────────────────────────
function ScreenCreateMatchday() {
  return (
    <AdminScreen
      activeTab="schedule"
      topBar={<AdminTopBar back={() => {}} title="Vòng 5 · Mới" />}
    >
      <div style={{ padding: '18px 18px 0' }}>
        <div style={{ marginBottom: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>
          THÊM VÀO LỊCH
        </div>
        <h2 style={{
          margin: '4px 0 8px 0',
          fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
          fontSize: 28, lineHeight: 1, letterSpacing: '-0.025em',
        }}>Vòng mới<span style={{ color: 'var(--green-500)' }}>.</span></h2>
        <p style={{ margin: '0 0 22px 0', fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 13, color: 'var(--ink-500)', lineHeight: 1.45 }}>
          Đặt lịch xong, mọi người sẽ thấy thông báo trên app vào sáng thứ Sáu trước trận.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <AdminField label="VÒNG SỐ" value="5" type="num" suffix="/ 8" hint="Tự gợi ý dựa trên mùa hiện tại." />

          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 12 }}>
            <AdminField label="NGÀY" value="T7, 22/11/2026" />
            <AdminField label="GIỜ" value="17:00" type="num" />
          </div>

          <AdminField label="SÂN" value="Sân Hồ Tây" hint="Mặc định nhớ địa điểm trận trước." />

          <AdminField label="GHI CHÚ (tuỳ chọn)" placeholder="VD: Mang theo nước, đến sớm 15p để bốc đội." multiline />
        </div>

        <div style={{ marginTop: 28, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <AdminButton fullWidth size="lg" variant="primary"
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}>
            Lưu vòng đấu
          </AdminButton>
          <AdminButton fullWidth variant="ghost">Huỷ</AdminButton>
        </div>
      </div>
    </AdminScreen>
  );
}

// ─────────────────────────────────────────────────────────────
// 04 · UPLOAD RESULTS — empty state, pick file
// ─────────────────────────────────────────────────────────────
function ScreenUploadEmpty() {
  return (
    <AdminScreen
      activeTab="results"
      topBar={<AdminTopBar />}
    >
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow="CSV · BẢNG ĐIỂM TRẬN" title="Ghi kết quả" />

        <p style={{ margin: '0 0 18px 0', fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 13, color: 'var(--ink-500)', lineHeight: 1.45 }}>
          Xuất từ Google Sheet → CSV → kéo vào đây. Mỗi hàng là một đĩa thủ.
        </p>

        {/* matchday picker */}
        <div style={{ marginBottom: 16 }}>
          <AdminField label="VÒNG ĐẤU" value="Vòng 5 · T7, 22/11" suffix="▾" />
        </div>

        {/* drop zone */}
        <div style={{
          background: '#fff',
          border: '2px dashed var(--ink-900)', borderRadius: 14,
          padding: '32px 20px',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
          textAlign: 'center',
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: 999,
            background: 'var(--yellow-500)',
            border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
          </div>
          <div style={{
            fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
            fontSize: 22, lineHeight: 1, letterSpacing: '-0.02em', color: 'var(--ink-900)',
          }}>Kéo file CSV<br/>vào đây<span style={{ color: 'var(--green-500)' }}>.</span></div>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)' }}>hoặc</span>
          <AdminButton variant="ink" size="md"
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>}>
            Chọn file từ thiết bị
          </AdminButton>
        </div>

        <div style={{
          marginTop: 16,
          background: 'var(--green-050)',
          border: '1.5px solid var(--green-700)', borderRadius: 10,
          padding: '12px 14px',
          display: 'flex', alignItems: 'flex-start', gap: 10,
        }}>
          <div style={{ flex: '0 0 auto', marginTop: 1 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--green-700)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 12, color: 'var(--green-700)', letterSpacing: '-0.01em' }}>Cần đúng định dạng?</div>
            <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-700)', lineHeight: 1.45 }}>
              Cột: <strong>name, team, g, a, b, d, t, stl, pp, mvp</strong>. Tải mẫu phía dưới.
            </div>
            <div style={{ marginTop: 10 }}>
              <AdminButton variant="secondary" size="sm"
                icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>}>
                Tải mẫu CSV
              </AdminButton>
            </div>
          </div>
        </div>
      </div>
    </AdminScreen>
  );
}

// ─────────────────────────────────────────────────────────────
// 05 · UPLOAD RESULTS — parsed preview, confirm
// ─────────────────────────────────────────────────────────────
function ScreenUploadPreview() {
  const rows = [
    { name: 'Quang Nguyễn Trân', team: 'G', g: 5, a: 3, b: 1, d: 2, t: 1, stl: 0, pp: 14, mvp: true },
    { name: 'Linh Phạm',         team: 'G', g: 4, a: 5, b: 0, d: 1, t: 2, stl: 0, pp: 13 },
    { name: 'Minh Đặng',         team: 'G', g: 3, a: 2, b: 2, d: 2, t: 1, stl: 0, pp: 12 },
    { name: 'Đức Trần',          team: 'G', g: 1, a: 3, b: 1, d: 1, t: 1, stl: 0, pp: 13 },
    { name: 'Mai Bùi',           team: 'G', g: 0, a: 0, b: 1, d: 2, t: 1, stl: 1, pp: 10 },
    { name: 'An Hoàng',          team: 'R', g: 3, a: 2, b: 0, d: 1, t: 2, stl: 1, pp: 14 },
    { name: 'Hiếu Vũ',           team: 'R', g: 2, a: 3, b: 1, d: 2, t: 1, stl: 0, pp: 13 },
    { name: 'Thảo Lê',           team: 'R', g: 2, a: 1, b: 1, d: 1, t: 2, stl: 0, pp: 12 },
    { name: 'Huy Ngô',           team: 'R', g: 1, a: 1, b: 0, d: 2, t: 1, stl: 1, pp: 11 },
    { name: 'Nam Đỗ',            team: 'R', g: 0, a: 0, b: 0, d: 1, t: 3, stl: 0, pp: 10 },
  ];
  return (
    <AdminScreen
      activeTab="results"
      topBar={<AdminTopBar back={() => {}} title="Xem trước · vong5.csv" />}
    >
      <div style={{ padding: '16px 18px 0' }}>
        {/* file pill */}
        <div style={{
          background: '#fff',
          border: '2px solid var(--ink-900)', borderRadius: 10,
          boxShadow: '0 2px 0 var(--ink-900)',
          padding: '10px 12px',
          display: 'flex', alignItems: 'center', gap: 10,
          marginBottom: 14,
        }}>
          <div style={{
            width: 32, height: 32, borderRadius: 6,
            background: 'var(--green-500)', border: '2px solid var(--ink-900)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto',
            fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 9, color: '#fff', letterSpacing: '0.05em',
          }}>CSV</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, color: 'var(--ink-900)' }}>vong5_ho_tay.csv</div>
            <div style={{ marginTop: 1, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)' }}>10 hàng · 3.2 KB · đã đọc</div>
          </div>
          <AdminChip variant="green">OK</AdminChip>
        </div>

        {/* score banner */}
        <div style={{
          background: 'var(--yellow-500)',
          border: '2px solid var(--ink-900)', borderRadius: 14,
          boxShadow: '0 4px 0 var(--ink-900)',
          padding: '14px 16px',
          marginBottom: 14,
        }}>
          <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-900)' }}>
            TỶ SỐ TRẬN · TỪ FILE
          </div>
          <div style={{
            marginTop: 6,
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--green-500)', border: '2px solid var(--ink-900)' }} />
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, letterSpacing: '0.06em' }}>TURTLE</span>
            </div>
            <div style={{
              fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic',
              fontSize: 36, lineHeight: 1, letterSpacing: '-0.025em',
              display: 'flex', alignItems: 'baseline', gap: 8,
            }}>
              <span>13</span>
              <span style={{ fontStyle: 'normal', fontWeight: 700, fontSize: 24, color: 'var(--ink-700)' }}>–</span>
              <span>9</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 11, letterSpacing: '0.06em' }}>DRAGON</span>
              <span style={{ width: 22, height: 22, borderRadius: 999, background: 'var(--red-500)', border: '2px solid var(--ink-900)' }} />
            </div>
          </div>
          <div style={{
            marginTop: 10, paddingTop: 10, borderTop: '1.5px dashed var(--ink-900)',
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <span style={{ padding: '3px 8px', background: 'var(--ink-900)', color: 'var(--yellow-500)', borderRadius: 4, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 9, letterSpacing: '0.08em' }}>★ MVP</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, color: 'var(--ink-900)' }}>Quang Nguyễn Trân</span>
          </div>
        </div>

        {/* parsed table */}
        <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>10 ĐĨA THỦ</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--green-700)' }}>✓ tên khớp roster</span>
        </div>

        <div style={{
          background: '#fff',
          border: '1px solid var(--ink-200)', borderRadius: 12,
          boxShadow: '0 4px 0 var(--ink-900)',
          overflow: 'hidden',
        }}>
          {/* table head */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '20px minmax(0,1fr) 22px 22px 22px 22px 22px 22px',
            gap: 6, alignItems: 'center',
            padding: '10px 12px',
            background: 'var(--green-050)',
            borderBottom: '1px solid var(--ink-200)',
            fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9,
            letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--ink-500)',
          }}>
            <div></div>
            <div>Đĩa thủ</div>
            <div style={{ textAlign: 'right' }}>G</div>
            <div style={{ textAlign: 'right' }}>A</div>
            <div style={{ textAlign: 'right' }}>B</div>
            <div style={{ textAlign: 'right' }}>D</div>
            <div style={{ textAlign: 'right' }}>T</div>
            <div style={{ textAlign: 'right' }}>PP</div>
          </div>
          {rows.map((r, i) => (
            <div key={i} style={{
              display: 'grid',
              gridTemplateColumns: '20px minmax(0,1fr) 22px 22px 22px 22px 22px 22px',
              gap: 6, alignItems: 'center',
              padding: '9px 12px',
              borderBottom: i < rows.length - 1 ? '1px solid var(--ink-100)' : 'none',
              background: r.mvp ? 'var(--yellow-100)' : '#fff',
            }}>
              <span style={{ width: 12, height: 12, borderRadius: 999, background: r.team === 'G' ? 'var(--green-500)' : 'var(--red-500)', border: '1.5px solid var(--ink-900)' }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12, color: 'var(--ink-900)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
                {r.mvp && <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 9, color: 'var(--ink-900)' }}>★</span>}
              </div>
              {['g','a','b','d','t','pp'].map(k => (
                <div key={k} style={{
                  textAlign: 'right',
                  fontFamily: 'var(--font-num)', fontVariantNumeric: 'tabular-nums',
                  fontWeight: 800, fontSize: 12, color: 'var(--ink-700)',
                }}>{r[k]}</div>
              ))}
            </div>
          ))}
        </div>

        <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <AdminButton fullWidth size="lg" variant="primary"
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>}>
            Xác nhận · Lưu kết quả vòng 5
          </AdminButton>
          <AdminButton fullWidth variant="ghost">Chọn file khác</AdminButton>
        </div>
      </div>
    </AdminScreen>
  );
}

// ─────────────────────────────────────────────────────────────
// 06 · PLAYERS ROSTER
// ─────────────────────────────────────────────────────────────
function ScreenPlayers() {
  const players = [
    { id: 'quang', name: 'Quang Nguyễn Trân', role: 'HANDLER', num: 11, gp: 4, status: 'active' },
    { id: 'linh',  name: 'Linh Phạm',         role: 'CUTTER',  num: 7,  gp: 4, status: 'active' },
    { id: 'minh',  name: 'Minh Đặng',         role: 'CUTTER',  num: 9,  gp: 4, status: 'active' },
    { id: 'an',    name: 'An Hoàng',          role: 'HANDLER', num: 3,  gp: 4, status: 'active' },
    { id: 'hieu',  name: 'Hiếu Vũ',           role: 'HANDLER', num: 22, gp: 4, status: 'active' },
    { id: 'thao',  name: 'Thảo Lê',           role: 'CUTTER',  num: 14, gp: 4, status: 'active' },
    { id: 'duc',   name: 'Đức Trần',          role: 'HANDLER', num: 4,  gp: 4, status: 'active' },
    { id: 'mai',   name: 'Mai Bùi',           role: 'CUTTER',  num: 8,  gp: 4, status: 'active' },
    { id: 'phuc',  name: 'Phúc Lương',        role: 'CUTTER',  num: 23, gp: 2, status: 'injured' },
    { id: 'binh',  name: 'Bình Tô',           role: 'HANDLER', num: 5,  gp: 0, status: 'archived' },
  ];

  const initials = (n) => n.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <AdminScreen
      activeTab="players"
      topBar={<AdminTopBar
        action={<button style={{
          all: 'unset', cursor: 'pointer',
          width: 38, height: 38, borderRadius: 999,
          background: 'var(--ink-900)', color: 'var(--yellow-500)',
          border: '2px solid var(--ink-900)', boxShadow: '0 2px 0 var(--ink-900)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
        </button>}
      />}
    >
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow="ROSTER MÙA 3" title="Đĩa thủ" />

        {/* search */}
        <div style={{
          background: '#fff',
          border: '2px solid var(--ink-900)', borderRadius: 10,
          boxShadow: '0 2px 0 var(--ink-900)',
          padding: '0 12px',
          display: 'flex', alignItems: 'center', gap: 8,
          height: 44, marginBottom: 12,
        }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--ink-500)" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/></svg>
          <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 14, color: 'var(--ink-300)' }}>Tìm theo tên hoặc số áo…</span>
        </div>

        {/* count bar */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <span style={{ padding: '5px 11px', background: 'var(--ink-900)', color: '#fff', border: '2px solid var(--ink-900)', borderRadius: 999, fontFamily: 'var(--font-sans)', fontWeight: 900, fontSize: 10, letterSpacing: '0.08em' }}>TẤT CẢ · 10</span>
          <span style={{ padding: '5px 11px', background: '#fff', color: 'var(--ink-700)', border: '2px solid var(--ink-300)', borderRadius: 999, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.08em' }}>ĐANG ĐẤU · 8</span>
          <span style={{ padding: '5px 11px', background: '#fff', color: 'var(--ink-700)', border: '2px solid var(--ink-300)', borderRadius: 999, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.08em' }}>LƯU TRỮ · 1</span>
        </div>

        {/* list */}
        <div style={{
          background: '#fff',
          border: '1px solid var(--ink-200)', borderRadius: 12,
          boxShadow: '0 4px 0 var(--ink-900)',
          overflow: 'hidden',
        }}>
          {players.map((p, i) => {
            const archived = p.status === 'archived';
            const injured = p.status === 'injured';
            return (
              <div key={p.id} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px 14px',
                borderBottom: i < players.length - 1 ? '1px solid var(--ink-100)' : 'none',
                background: archived ? 'var(--ink-100)' : '#fff',
                opacity: archived ? 0.7 : 1,
              }}>
                <span style={{
                  width: 38, height: 38, borderRadius: 999,
                  background: archived ? 'var(--ink-300)' : 'var(--yellow-500)',
                  border: '2px solid var(--ink-900)',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
                  fontSize: 14, color: 'var(--ink-900)', flex: '0 0 auto',
                }}>{initials(p.name)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                    <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 14, color: 'var(--ink-900)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
                  </div>
                  <div style={{ marginTop: 2, display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--ink-500)' }}>
                    <span style={{ fontWeight: 800, letterSpacing: '0.06em' }}>#{p.num}</span>
                    <span>·</span>
                    <span style={{ fontWeight: 700, letterSpacing: '0.08em' }}>{p.role}</span>
                    <span>·</span>
                    <span>{p.gp} trận</span>
                  </div>
                </div>
                {injured && <AdminChip variant="red">CHẤN THƯƠNG</AdminChip>}
                {archived && <AdminChip variant="paper">LƯU TRỮ</AdminChip>}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ink-300)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </div>
            );
          })}
        </div>
      </div>
    </AdminScreen>
  );
}

// ─────────────────────────────────────────────────────────────
// 07 · ADD / EDIT PLAYER
// ─────────────────────────────────────────────────────────────
function ScreenAddPlayer() {
  return (
    <AdminScreen
      activeTab="players"
      topBar={<AdminTopBar back={() => {}} title="Thêm đĩa thủ" />}
    >
      <div style={{ padding: '18px 18px 0' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>
          MỚI · MÙA 3
        </div>
        <h2 style={{
          margin: '4px 0 18px 0',
          fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
          fontSize: 28, lineHeight: 1, letterSpacing: '-0.025em',
        }}>Thêm đĩa thủ<span style={{ color: 'var(--green-500)' }}>.</span></h2>

        {/* avatar picker */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 14,
          padding: '14px',
          background: '#fff',
          border: '2px solid var(--ink-900)', borderRadius: 12,
          boxShadow: '0 4px 0 var(--ink-900)',
          marginBottom: 18,
        }}>
          <div style={{
            width: 60, height: 60, borderRadius: 999,
            background: 'var(--yellow-500)',
            border: '2px dashed var(--ink-900)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flex: '0 0 auto',
          }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--ink-900)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M20 21a8 8 0 1 0-16 0"/></svg>
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, color: 'var(--ink-900)' }}>Ảnh đại diện</div>
            <div style={{ marginTop: 2, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)' }}>Tuỳ chọn · sẽ dùng chữ cái nếu để trống</div>
          </div>
          <AdminButton variant="secondary" size="sm">Chọn ảnh</AdminButton>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <AdminField label="HỌ VÀ TÊN" placeholder="VD: Phúc Lương" hint="Giữ dấu tiếng Việt." />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 12 }}>
            <AdminField label="SỐ ÁO" placeholder="23" type="num" />
            <AdminField label="VỊ TRÍ" value="HANDLER" suffix="▾" />
          </div>
          <AdminField label="BIỆT DANH (tuỳ chọn)" placeholder="VD: Phúc 'Layout'" />

          {/* status segmented */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>TRẠNG THÁI</label>
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
              background: '#fff',
              border: '2px solid var(--ink-900)', borderRadius: 10,
              boxShadow: '0 2px 0 var(--ink-900)',
              padding: 4, gap: 4,
            }}>
              {[
                { id: 'active', label: 'Đang đấu', active: true },
                { id: 'injured', label: 'Chấn thương' },
                { id: 'archived', label: 'Lưu trữ' },
              ].map(s => (
                <div key={s.id} style={{
                  textAlign: 'center', padding: '8px 4px',
                  background: s.active ? 'var(--green-500)' : 'transparent',
                  color: s.active ? '#fff' : 'var(--ink-700)',
                  border: '2px solid ' + (s.active ? 'var(--ink-900)' : 'transparent'),
                  borderRadius: 6,
                  fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 11,
                  letterSpacing: '-0.01em',
                }}>{s.label}</div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 28, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <AdminButton fullWidth size="lg" variant="primary"
            icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>}>
            Thêm vào roster
          </AdminButton>
          <AdminButton fullWidth variant="ghost">Huỷ</AdminButton>
        </div>
      </div>
    </AdminScreen>
  );
}

// ─────────────────────────────────────────────────────────────
// 08 · SEASONS
// ─────────────────────────────────────────────────────────────
function ScreenSeasons() {
  return (
    <AdminScreen
      activeTab="seasons"
      topBar={<AdminTopBar />}
    >
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow="QUẢN LÝ MÙA" title="Mùa giải" />

        {/* Current season — hero */}
        <div style={{
          background: '#fff',
          border: '2px solid var(--ink-900)', borderRadius: 14,
          boxShadow: '0 4px 0 var(--ink-900)',
          padding: '18px 18px 16px',
          marginBottom: 18,
          position: 'relative', overflow: 'hidden',
        }}>
          {/* corner mark */}
          <div style={{ position: 'absolute', top: 14, right: 14 }}>
            <AdminChip variant="green">ĐANG DIỄN RA</AdminChip>
          </div>
          <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--green-700)' }}>HIỆN TẠI</div>
          <h2 style={{
            margin: '4px 0 0 0',
            fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
            fontSize: 56, lineHeight: 0.9, letterSpacing: '-0.035em',
            color: 'var(--ink-900)',
          }}>Mùa <span style={{ color: 'var(--green-500)' }}>3</span></h2>

          <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 24, lineHeight: 1, color: 'var(--ink-900)' }}>4<span style={{ color: 'var(--ink-300)', fontWeight: 700 }}>/8</span></div>
              <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>VÒNG</div>
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 24, lineHeight: 1, color: 'var(--ink-900)' }}>12</div>
              <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>ĐĨA THỦ</div>
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 24, lineHeight: 1, color: 'var(--ink-900)' }}>10/26<span style={{ color: 'var(--ink-300)', fontWeight: 700, fontSize: 18 }}> →</span></div>
              <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>BẮT ĐẦU</div>
            </div>
          </div>

          {/* progress bar */}
          <div style={{ marginTop: 16 }}>
            <div style={{
              height: 14, background: 'var(--green-050)',
              border: '2px solid var(--ink-900)', borderRadius: 999,
              overflow: 'hidden', position: 'relative',
            }}>
              <div style={{
                position: 'absolute', top: 0, bottom: 0, left: 0,
                width: '50%', background: 'var(--green-500)',
                borderRight: '2px solid var(--ink-900)',
              }} />
            </div>
            <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--ink-500)' }}>
              <span>Còn 4 vòng nữa</span>
              <span>Kết thúc 14/12</span>
            </div>
          </div>

          <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
            <AdminButton variant="secondary" size="sm">Sửa thông tin</AdminButton>
            <AdminButton variant="ink" size="sm">Xem bảng xếp hạng →</AdminButton>
          </div>
        </div>

        {/* Start new */}
        <div style={{
          padding: '16px 16px',
          background: 'var(--yellow-500)',
          border: '2px solid var(--ink-900)', borderRadius: 12,
          boxShadow: '0 4px 0 var(--ink-900)',
          marginBottom: 22,
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 8,
              background: 'var(--ink-900)', color: 'var(--yellow-500)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto',
            }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 18, lineHeight: 1, letterSpacing: '-0.02em', color: 'var(--ink-900)' }}>Bắt đầu mùa 4?</div>
              <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 12, color: 'var(--ink-700)', lineHeight: 1.4 }}>
                Mùa 3 sẽ được đóng và lưu trữ. Bảng xếp hạng reset.
              </div>
              <div style={{ marginTop: 10 }}>
                <AdminButton variant="ink" size="sm"
                  icon={<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>}>
                  Tạo mùa mới
                </AdminButton>
              </div>
            </div>
          </div>
        </div>

        {/* Archive */}
        <div style={{ marginBottom: 10, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
          ĐÃ LƯU TRỮ · 2 MÙA
        </div>
        {[
          { n: 2, range: '07/26 → 09/26', winner: 'Linh Phạm', games: 8 },
          { n: 1, range: '03/26 → 05/26', winner: 'Quang Nguyễn Trân', games: 6 },
        ].map(s => (
          <div key={s.n} style={{
            background: '#fff',
            border: '1px solid var(--ink-200)', borderRadius: 12,
            boxShadow: '0 2px 0 var(--ink-900)',
            padding: '12px 14px',
            display: 'flex', alignItems: 'center', gap: 12,
            marginBottom: 10,
          }}>
            <div style={{
              width: 48, height: 48, borderRadius: 8,
              background: 'var(--ink-100)', border: '1.5px solid var(--ink-300)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              flex: '0 0 auto',
            }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 7, letterSpacing: '0.12em', color: 'var(--ink-500)' }}>MÙA</span>
              <span style={{ fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic', fontSize: 22, lineHeight: 1, color: 'var(--ink-900)' }}>{s.n}</span>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, color: 'var(--ink-900)' }}>{s.range}</div>
              <div style={{ marginTop: 3, display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 11, color: 'var(--ink-500)' }}>
                <span style={{ padding: '1px 6px', background: 'var(--ink-900)', color: 'var(--yellow-500)', borderRadius: 3, fontWeight: 900, fontSize: 8, letterSpacing: '0.08em' }}>★</span>
                <span>{s.winner}</span>
                <span>·</span>
                <span>{s.games} trận</span>
              </div>
            </div>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ink-300)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
          </div>
        ))}
      </div>
    </AdminScreen>
  );
}

// ─────────────────────────────────────────────────────────────
// 09 · SEASON ZERO — first-run / between-seasons empty state
// Shown when no season has been started yet. The "0" is part of the
// design language: it's a placeholder season ready to become Mùa 1.
// ─────────────────────────────────────────────────────────────
function ScreenSeasonZero() {
  return (
    <AdminScreen
      activeTab="seasons"
      topBar={<AdminTopBar />}
    >
      <div style={{ padding: '20px 18px 0' }}>
        <SectionHead eyebrow="CHƯA CÓ MÙA NÀO" title="Mùa giải" />

        {/* The zero card — a big italic 0 framed like a real season card,
            but emptied out. The slash hints at "0/?" future seasons. */}
        <div style={{
          position: 'relative', overflow: 'hidden',
          background: 'var(--paper)',
          border: '2px dashed var(--ink-900)', borderRadius: 14,
          padding: '24px 20px 22px',
          marginBottom: 18,
        }}>
          {/* faint diagonal ticker reading future season numbers */}
          <div aria-hidden style={{
            position: 'absolute', top: 14, right: -14, transform: 'rotate(90deg)',
            transformOrigin: 'top right',
            fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic',
            fontSize: 13, letterSpacing: '0.3em', color: 'var(--ink-200)',
            whiteSpace: 'nowrap', userSelect: 'none',
          }}>1 · 2 · 3 · 4 · 5 · 6 · …</div>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>SẴN SÀNG</div>
              <h2 style={{
                margin: '4px 0 0 0',
                fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic',
                fontSize: 64, lineHeight: 0.9, letterSpacing: '-0.035em',
                color: 'var(--ink-300)',
              }}>Mùa <span style={{ color: 'var(--ink-900)' }}>0</span></h2>
              <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 12, color: 'var(--ink-500)' }}>
                Chưa khởi động · sẽ thành <strong style={{ color: 'var(--green-700)' }}>Mùa 1</strong> khi bạn bắt đầu.
              </div>
            </div>
          </div>

          {/* placeholder stat grid — present but neutralised */}
          <div style={{
            marginTop: 18, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 4,
          }}>
            {[
              { lbl: 'VÒNG', v: '0', sub: '/—' },
              { lbl: 'ĐĨA THỦ', v: '0' },
              { lbl: 'BẮT ĐẦU', v: '—' },
            ].map(s => (
              <div key={s.lbl}>
                <div style={{
                  fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic',
                  fontSize: 24, lineHeight: 1, color: 'var(--ink-300)',
                }}>{s.v}{s.sub && <span style={{ color: 'var(--ink-200)', fontWeight: 700 }}>{s.sub}</span>}</div>
                <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>{s.lbl}</div>
              </div>
            ))}
          </div>

          {/* hollow progress bar */}
          <div style={{ marginTop: 16 }}>
            <div style={{
              height: 14, background: '#fff',
              border: '2px dashed var(--ink-300)', borderRadius: 999,
            }} />
            <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: 11, color: 'var(--ink-500)' }}>
              <span>Mùa chưa bắt đầu</span>
              <span>0 / 0 vòng</span>
            </div>
          </div>
        </div>

        {/* CTA — the prominent action on this screen */}
        <div style={{
          background: 'var(--green-500)',
          border: '2px solid var(--ink-900)', borderRadius: 14,
          boxShadow: '0 4px 0 var(--ink-900)',
          padding: '16px 18px',
          marginBottom: 18,
          color: '#fff',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div style={{
              width: 38, height: 38, borderRadius: 8,
              background: 'var(--ink-900)', color: 'var(--green-500)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto',
              boxShadow: '0 2px 0 rgba(0,0,0,0.3)',
            }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8" fill="currentColor" stroke="none"/></svg>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 900, fontStyle: 'italic', fontSize: 20, lineHeight: 1, letterSpacing: '-0.025em' }}>Khởi động Mùa 1.</div>
              <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 600, fontSize: 12, lineHeight: 1.4, color: 'rgba(255,255,255,0.92)' }}>
                Đặt tên, số vòng, ngày bắt đầu — rồi mở bảng xếp hạng cho cả league.
              </div>
              <div style={{ marginTop: 12 }}>
                <AdminButton variant="ink" size="md"
                  icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>}>
                  Bắt đầu mùa đầu tiên
                </AdminButton>
              </div>
            </div>
          </div>
        </div>

        {/* What you'll do next — a tiny roadmap so it doesn't feel empty */}
        <div style={{ marginBottom: 10, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
          BƯỚC TIẾP THEO
        </div>
        <div style={{
          background: '#fff',
          border: '1px solid var(--ink-200)', borderRadius: 12,
          boxShadow: '0 2px 0 var(--ink-900)',
          overflow: 'hidden',
        }}>
          {[
            { n: 1, t: 'Thêm đĩa thủ vào roster', s: 'Tối thiểu 10 người cho hat draft.', done: false },
            { n: 2, t: 'Đặt lịch vòng đầu tiên',  s: 'Ngày, giờ, sân — gửi notif cho cả nhóm.', done: false },
            { n: 3, t: 'Ghi kết quả sau trận',    s: 'Tải CSV → bảng xếp hạng tự cập nhật.', done: false },
          ].map((step, i, arr) => (
            <div key={step.n} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '12px 14px',
              borderBottom: i < arr.length - 1 ? '1px solid var(--ink-100)' : 'none',
            }}>
              <span style={{
                width: 30, height: 30, borderRadius: 999,
                background: 'var(--paper)', border: '2px solid var(--ink-900)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: 'var(--font-num)', fontWeight: 900, fontStyle: 'italic',
                fontSize: 13, color: 'var(--ink-900)', flex: '0 0 auto',
              }}>{step.n}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, color: 'var(--ink-900)' }}>{step.t}</div>
                <div style={{ marginTop: 2, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 11, color: 'var(--ink-500)', lineHeight: 1.35 }}>{step.s}</div>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--ink-300)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </div>
          ))}
        </div>

        {/* Archive — empty */}
        <div style={{ marginTop: 22, marginBottom: 10, fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 10, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--ink-500)' }}>
          ĐÃ LƯU TRỮ
        </div>
        <div style={{
          padding: '20px 16px',
          background: '#fff',
          border: '1px dashed var(--ink-300)', borderRadius: 12,
          textAlign: 'center',
        }}>
          <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 800, fontSize: 13, color: 'var(--ink-700)', letterSpacing: '-0.01em' }}>
            Chưa có mùa nào kết thúc.
          </div>
          <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontWeight: 500, fontSize: 12, color: 'var(--ink-500)' }}>
            Mùa đầu tiên của bạn sẽ xuất hiện ở đây.
          </div>
        </div>
      </div>
    </AdminScreen>
  );
}

Object.assign(window, {
  ScreenLogin,
  ScreenSchedule, ScreenCreateMatchday,
  ScreenUploadEmpty, ScreenUploadPreview,
  ScreenPlayers, ScreenAddPlayer,
  ScreenSeasons, ScreenSeasonZero,
});
