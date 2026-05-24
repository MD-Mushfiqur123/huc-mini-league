import type { Metadata } from 'next';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import { getActiveSeason } from '@/lib/db';
import { SCORE_FORMULA } from '@/lib/scoring';
import FaqToc, { FaqTocMobile } from './FaqToc';
import ScoringExample from './ScoringExample';

export const metadata: Metadata = {
  title: 'Gì Vậy? · Hanoi Ultimate Club',
  description: 'Hướng dẫn về thể thức giải, luật chơi, cách tính điểm và xếp hạng của Hanoi Ultimate Club - King and Queen League.',
};

export const dynamic = 'force-dynamic';

function StatPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded bg-ink-100 px-1.5 py-0.5 font-mono text-sm font-bold text-ink-900">
      {children}
    </span>
  );
}

function ChainChip({ children, dimmed }: { children: React.ReactNode; dimmed?: boolean }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 font-sans text-sm font-bold ${dimmed ? 'bg-ink-100 text-ink-700' : 'bg-green-100 text-green-800'}`}>
      {children}
    </span>
  );
}

export default function FaqPage() {
  const season = getActiveSeason();
  const seasonLabel = season ? `Mùa ${season.number}` : 'Hanoi Ultimate Club';

  return (
    <>
      <NavBar season={seasonLabel} />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6 md:py-8">
        <h1 className="mb-6 font-display text-3xl font-black tracking-tight text-ink-900 md:mb-8 md:text-4xl">
          Gì Vậy?
        </h1>

        <FaqTocMobile />

        <div className="flex flex-col gap-6 md:flex-row md:gap-8">
          <aside className="md:sticky md:top-[84px] md:h-fit md:w-[220px] md:shrink-0">
            <FaqToc />
          </aside>

          <div className="min-w-0 flex-1 space-y-10">
            <section id="the-thuc">
              <h2 className="mb-3 font-display text-xl font-black text-ink-900 md:text-2xl">Thể thức giải</h2>
              <ul className="list-disc space-y-2 pl-5 font-sans text-base leading-relaxed text-ink-700">
                <li>Mỗi mùa giải có nhiều tuần thi đấu, mỗi tuần có nhiều trận. Số lượng cụ thể do ban tổ chức quyết định trước khi mùa bắt đầu.</li>
                <li>Mùa giải đầu tiên có <strong>5 tuần</strong>, mỗi tuần có <strong>2 trận</strong>.</li>
                <li><strong>Đội hình</strong>: trong cùng một tuần, đội hình có thể được bốc thăm lại giữa các trận — bạn có thể chơi cho hai đội khác nhau trong cùng một tuần.</li>
                <li>Mỗi trận có 2 đội: <strong className="text-green-700">TURTLE</strong> (xanh) đấu với <strong className="text-red-600">DRAGON</strong> (đỏ).</li>
                <li>Đội hình hỗn hợp nam–nữ. Khi xếp hạng có hòa điểm, đĩa thủ nữ được ưu tiên (xem <a href="#xep-hang" className="font-bold text-green-700 underline">Xếp hạng</a>).</li>
              </ul>
            </section>

            <section id="luat">
              <h2 className="mb-3 font-display text-xl font-black text-ink-900 md:text-2xl">Luật chơi</h2>
              <ul className="list-disc space-y-2 pl-5 font-sans text-base leading-relaxed text-ink-700">
                <li><strong>Format</strong>:
                  <ul className="mt-1 list-[circle] space-y-1 pl-5">
                    <li><strong>Thể thức</strong>: 6v6.</li>
                    <li><strong>Stall count</strong>: 7.</li>
                    <li><strong>Gender ratio</strong>: Ít nhất 1 nữ.</li>
                    <li>Sau khi ghi điểm, hai đội reset và pull để bắt đầu điểm mới. </li>
                  </ul>
                </li>
                <li><strong>Thời gian trận đấu</strong>:
                  <ul className="mt-1 list-[circle] space-y-1 pl-5">
                    <li><strong>Soft cap</strong> 50 phút — nếu đồng hồ chạm 50&apos; trong khi đang chơi một điểm, đánh nốt điểm đó rồi kết thúc trận.</li>
                    <li><strong>Hard cap</strong> 55 phút — nếu đồng hồ chạm 55&apos; (trước hoặc sau khi xong một điểm), trận kết thúc ngay lập tức.</li>
                  </ul>
                </li>
                <li><strong>Bộ thống kê per-trận</strong>:
                  <ul className="mt-1 space-y-1 pl-1 font-sans text-sm">
                    <li><StatPill>G</StatPill> — Goal (ghi điểm)</li>
                    <li><StatPill>A</StatPill> — Assist (kiến tạo)</li>
                    <li><StatPill>B</StatPill> — Block (chặn đĩa của đối thủ)</li>
                    <li><StatPill>TA</StatPill> — Throwaway (ném hỏng, đối thủ nhặt được)</li>
                    <li><StatPill>Dr</StatPill> — Drop (rớt đĩa)</li>
                    <li><StatPill>STL</StatPill> — Stall (bên phòng thủ đếm quá 7 mà đĩa vẫn chưa được ném)</li>
                    <li><StatPill>C</StatPill> — Callahan (block ngay trong end zone, ghi điểm trực tiếp)</li>
                    <li><StatPill>PP</StatPill> — Point Played (số điểm đã tham gia)</li>
                  </ul>
                </li>
              </ul>
            </section>

            <section id="tinh-diem">
              <h2 className="mb-3 font-display text-xl font-black text-ink-900 md:text-2xl">Tính điểm</h2>
              <p className="mb-3 font-sans text-base leading-relaxed text-ink-700">
                Điểm số cá nhân của mỗi đĩa thủ trong mùa giải được tính theo công thức:
              </p>
              <div className="my-3 block rounded-lg bg-ink-50 px-4 py-3 text-center font-mono text-base font-bold text-ink-900 md:text-lg">
                Score = {SCORE_FORMULA}
              </div>
              <ul className="list-disc space-y-1.5 pl-5 font-sans text-base leading-relaxed text-ink-700">
                <li><strong>PD</strong> (point differential) = số điểm đội bạn ghi − số điểm đối thủ ghi, cộng dồn cả mùa.</li>
                <li><strong>G + A + B</strong> — cộng thẳng vào điểm.</li>
                <li><strong>(TA + D) ÷ 2</strong> — bị trừ một nửa cho mỗi lần ném hỏng hoặc rớt đĩa.</li>
                <li><strong>STL</strong> — bị trừ điểm.</li>
                <li><strong>2C</strong> — Callahan được nhân đôi vì là pha đĩa hiếm.</li>
              </ul>
              <ScoringExample />
              <p className="mt-3 font-sans text-sm leading-relaxed text-ink-500">
                Điểm của một trận dùng cùng công thức, chỉ thay PD bằng hiệu số của riêng trận đó.
              </p>
            </section>

            <section id="xep-hang">
              <h2 className="mb-3 font-display text-xl font-black text-ink-900 md:text-2xl">Xếp hạng</h2>
              <p className="mb-3 font-sans text-base leading-relaxed text-ink-700">
                Bảng xếp hạng sắp theo Score giảm dần. Khi hòa điểm, áp dụng chuỗi tiêu chí phụ sau:
              </p>
              <div data-tb-chain className="mb-4 flex flex-wrap items-center gap-2">
                <ChainChip>Score</ChainChip>
                <span className="text-ink-500">→</span>
                <ChainChip>Nữ-first</ChainChip>
                <span className="text-ink-500">→</span>
                <ChainChip dimmed>W</ChainChip>
                <span className="text-ink-500">→</span>
                <ChainChip dimmed>PP</ChainChip>
                <span className="text-ink-500">→</span>
                <ChainChip dimmed>(G+A+B)</ChainChip>
                <span className="text-ink-500">→</span>
                <ChainChip dimmed>TA+Dr ít hơn</ChainChip>
                <span className="text-ink-500">→</span>
                <ChainChip dimmed>A→Z</ChainChip>
              </div>
              <ul className="list-disc space-y-2 pl-5 font-sans text-base leading-relaxed text-ink-700">
                <li><strong>Nữ-first</strong>: khi hai đĩa thủ cùng Score, đĩa thủ nữ xếp trên đĩa thủ nam.</li>
                <li>Sau đó xét theo thứ tự: <strong>W</strong> (trận thắng) → <strong>PP</strong> (điểm tham gia) → <strong>G+A+B</strong> (tổng đóng góp tấn công + phòng thủ).</li>
                <li>Nếu vẫn hòa: <strong>ít TA+Dr hơn xếp trên</strong> (ưu tiên chơi sạch).</li>
                <li>Cuối cùng: thứ tự bảng chữ cái theo tên (A→Z) — đảm bảo hạng luôn được phân định.</li>
                <li><strong>King / Queen</strong>: cuối mùa, đĩa thủ nam có Score cao nhất được trao danh hiệu King, đĩa thủ nữ cao nhất là Queen. Danh hiệu được lưu lại khi mùa kết thúc.</li>
                <li><strong>MVP của trận</strong>: đĩa thủ có Score cao nhất trong hai đội. Khi hòa, dùng chuỗi tiêu chí phụ tương tự (Nữ-first → W → PP → (G+A+B) → ít TA+Dr → A→Z).</li>
              </ul>
            </section>

            <section id="cau-hoi">
              <h2 className="mb-3 font-display text-xl font-black text-ink-900 md:text-2xl">Câu hỏi thường gặp</h2>
              <div className="space-y-3">
                <details className="rounded-lg border-2 border-ink-200 bg-white p-3">
                  <summary className="cursor-pointer font-sans text-base font-bold text-ink-900">
                    Giải thưởng là gì?
                  </summary>
                  <p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
                    Giải thưởng bao gồm quyền chém gió và phần thưởng được trích ra từ lệ phí bạn đã đóng để tham gia giải này. Chi tiết về cơ cấu giải thưởng sẽ được update khi Chủ Tịch Đăng ký sớ.
                  </p>
                </details>

                <details className="rounded-lg border-2 border-ink-200 bg-white p-3">
                  <summary className="cursor-pointer font-sans text-base font-bold text-ink-900">
                    Tại sao tôi không có trong BXH?
                  </summary>
                  <p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
                    Bạn cần đăng ký tham gia và được admin thêm vào danh sách.
                  </p>
                </details>

                <details className="rounded-lg border-2 border-ink-200 bg-white p-3">
                  <summary className="cursor-pointer font-sans text-base font-bold text-ink-900">
                    MVP của trận được tính thế nào?
                  </summary>
                  <p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
                    Đĩa thủ có điểm Score cao nhất giữa hai đội trong trận đó. Khi hòa, luật xếp hạng được áp dụng. Xem <a href="#xep-hang" className="font-bold text-green-700 underline">Xếp hạng</a> để rõ hơn chi tiết.
                  </p>
                </details>

                <details className="rounded-lg border-2 border-ink-200 bg-white p-3">
                  <summary className="cursor-pointer font-sans text-base font-bold text-ink-900">
                    Nếu không đủ người ra sân thì sao?
                  </summary>
                  <p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
                    Trong trường hợp số người trên sân dưới <strong>14</strong> người (12 người trên sân và 2 người phụ trách hỗ trợ vận hành), trận đấu sẽ được hoãn đến tuần sau.
                  </p>
                </details>

                <details className="rounded-lg border-2 border-ink-200 bg-white p-3">
                  <summary className="cursor-pointer font-sans text-base font-bold text-ink-900">
                    Số tuần / trận của mùa giải có thể thay đổi không?
                  </summary>
                  <p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
                    Admin có thể chỉnh <code>total_weeks</code> và <code>games_per_week</code> khi mùa giải đang ở trạng thái <em>draft</em>. Khi mùa chuyển sang <em>active</em>, các trường này bị khoá lại để bảo toàn lịch sử thi đấu.
                  </p>
                </details>
              </div>
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
