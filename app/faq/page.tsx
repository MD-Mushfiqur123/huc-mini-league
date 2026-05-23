import type { Metadata } from 'next';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import { getActiveSeason } from '@/lib/db';
import { SCORE_FORMULA } from '@/lib/scoring';
import { TIEBREAKER_REST } from '@/lib/tiebreakers';
import FaqToc from './FaqToc';
import ScoringExample from './ScoringExample';

export const metadata: Metadata = {
  title: 'Gì Vậy? · HUC 5v5',
  description: 'Hướng dẫn về thể thức giải, luật chơi, cách tính điểm và xếp hạng của HUC Mini League.',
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
  const seasonLabel = season ? `Mùa ${season.number}` : 'HUC 5v5';

  return (
    <>
      <NavBar season={seasonLabel} />
      <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6 md:py-8">
        <h1 className="mb-6 font-display text-3xl font-black tracking-tight text-ink-900 md:mb-8 md:text-4xl">
          Gì Vậy?
        </h1>

        <div className="flex flex-col gap-6 md:flex-row md:gap-8">
          <aside className="md:sticky md:top-[84px] md:h-fit md:w-[220px] md:shrink-0">
            <FaqToc />
          </aside>

          <div className="min-w-0 flex-1 space-y-10">
            <section id="the-thuc">
              <h2 className="mb-3 font-display text-xl font-black text-ink-900 md:text-2xl">Thể thức giải</h2>
              <ul className="list-disc space-y-2 pl-5 font-sans text-base leading-relaxed text-ink-700">
                <li>Giải Ultimate Frisbee mini theo thể thức <strong>5v5 hat-format</strong> — cầu thủ đăng ký cá nhân, ban tổ chức bốc thăm chia đội.</li>
                <li>Mỗi mùa giải có nhiều tuần thi đấu, mỗi tuần có nhiều trận. Số lượng cụ thể do ban tổ chức quyết định trước khi mùa bắt đầu.</li>
                <li><strong>Hat reshuffle</strong>: trong cùng một tuần, đội hình có thể được bốc thăm lại giữa các trận — bạn có thể chơi cho hai đội khác nhau trong cùng một tuần.</li>
                <li>Mỗi trận có 2 đội: <strong className="text-green-700">TURTLE</strong> (xanh) đấu với <strong className="text-red-600">DRAGON</strong> (đỏ).</li>
                <li>Đội hình hỗn hợp nam–nữ. Khi xếp hạng có hòa điểm, cầu thủ nữ được ưu tiên (xem <a href="#xep-hang" className="font-bold text-green-700 underline">Xếp hạng</a>).</li>
              </ul>
            </section>

            <section id="luat">
              <h2 className="mb-3 font-display text-xl font-black text-ink-900 md:text-2xl">Luật chơi</h2>
              <ul className="list-disc space-y-2 pl-5 font-sans text-base leading-relaxed text-ink-700">
                <li><strong>Tinh thần</strong>: Ultimate Frisbee là môn không tiếp xúc thân thể, người chơi tự gọi lỗi — &ldquo;spirit of the game&rdquo;.</li>
                <li><strong>Thời gian trận đấu</strong>:
                  <ul className="mt-1 list-[circle] space-y-1 pl-5">
                    <li><strong>Soft cap</strong> 50 phút — nếu đồng hồ chạm 50&apos; trong khi đang chơi một điểm, đánh nốt điểm đó rồi kết thúc trận.</li>
                    <li><strong>Hard cap</strong> 55 phút — nếu đồng hồ chạm 55&apos; (trước hoặc sau khi xong một điểm), trận kết thúc ngay lập tức.</li>
                  </ul>
                </li>
                <li><strong>Bộ thống kê per-trận</strong>:
                  <ul className="mt-1 space-y-1 pl-1 font-sans text-sm">
                    <li><StatPill>G</StatPill> — goal (ghi điểm)</li>
                    <li><StatPill>A</StatPill> — assist (kiến tạo)</li>
                    <li><StatPill>B</StatPill> — block (chặn đĩa của đối thủ)</li>
                    <li><StatPill>TA</StatPill> — throwaway (ném hỏng, đối thủ nhặt được)</li>
                    <li><StatPill>D</StatPill> — drop (rớt đĩa)</li>
                    <li><StatPill>STL</StatPill> — steal (cướp đĩa từ đối thủ)</li>
                    <li><StatPill>C</StatPill> — callahan (block ngay trong end zone, ghi điểm trực tiếp)</li>
                    <li><StatPill>PP</StatPill> — point played (số điểm được tham gia)</li>
                  </ul>
                </li>
              </ul>
            </section>

            <section id="tinh-diem">
              <h2 className="mb-3 font-display text-xl font-black text-ink-900 md:text-2xl">Tính điểm</h2>
              <p className="mb-3 font-sans text-base leading-relaxed text-ink-700">
                Điểm số cá nhân của mỗi cầu thủ trong mùa giải được tính theo công thức:
              </p>
              <div className="my-3 block rounded-lg bg-ink-50 px-4 py-3 text-center font-mono text-base font-bold text-ink-900 md:text-lg">
                Score = {SCORE_FORMULA}
              </div>
              <ul className="list-disc space-y-1.5 pl-5 font-sans text-base leading-relaxed text-ink-700">
                <li><strong>PD</strong> (point differential) = số điểm đội bạn ghi − số điểm đối thủ ghi, cộng dồn cả mùa.</li>
                <li><strong>G + A + B</strong> — cộng thẳng vào điểm.</li>
                <li><strong>(TA + D) ÷ 2</strong> — bị trừ một nửa cho mỗi lần ném hỏng hoặc rớt đĩa.</li>
                <li><strong>STL</strong> — <em>bị trừ điểm</em>. Đây là <strong>thiết kế giải, không phải typo</strong> — steal được coi như cơ hội phòng ngự bị bỏ lỡ, không phải thành tích.</li>
                <li><strong>2C</strong> — callahan được nhân đôi vì là pha bóng hiếm.</li>
              </ul>
              <ScoringExample />
              <p className="mt-3 font-sans text-sm leading-relaxed text-ink-500">
                Điểm của một trận cụ thể (MatchScore) dùng cùng công thức, chỉ thay PD bằng hiệu số của riêng trận đó.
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
                {TIEBREAKER_REST.map(k => (
                  <span key={k} className="contents">
                    <span className="text-ink-500">→</span>
                    <ChainChip dimmed>{k.toUpperCase()}</ChainChip>
                  </span>
                ))}
              </div>
              <ul className="list-disc space-y-2 pl-5 font-sans text-base leading-relaxed text-ink-700">
                <li><strong>Nữ-first</strong>: khi hai cầu thủ cùng Score, cầu thủ nữ xếp trên cầu thủ nam.</li>
                <li>Sau Score và Nữ-first, lần lượt xét: <strong>W</strong> (số trận thắng), <strong>PP</strong> (số điểm tham gia), <strong>G</strong>, <strong>A</strong>, <strong>B</strong>.</li>
                <li><strong>King / Queen</strong>: cuối mùa, cầu thủ nam có Score cao nhất được trao danh hiệu King, cầu thủ nữ cao nhất là Queen. Danh hiệu được lưu lại khi mùa kết thúc.</li>
                <li><strong>MVP của trận</strong>: cầu thủ có MatchScore cao nhất trong hai đội. Khi hòa, dùng chuỗi tiêu chí phụ tương tự (Nữ-first → W → PP → G → A → B).</li>
              </ul>
            </section>

            <section id="cau-hoi">
              <h2 className="mb-3 font-display text-xl font-black text-ink-900 md:text-2xl">Câu hỏi thường gặp</h2>
              <div className="space-y-3">
                <details className="rounded-lg border-2 border-ink-200 bg-white p-3">
                  <summary className="cursor-pointer font-sans text-base font-bold text-ink-900">
                    Tại sao tôi không có trong BXH?
                  </summary>
                  <p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
                    Bạn cần có ít nhất 1 trận hoàn thành thì mới xuất hiện ở các bảng Top G/A/B/W/PP và panel King/Queen. Trên BXH chính thì mọi cầu thủ trong danh sách mùa đều có hàng, kể cả khi chưa thi đấu (các chỉ số sẽ là 0).
                  </p>
                </details>
                <details className="rounded-lg border-2 border-ink-200 bg-white p-3">
                  <summary className="cursor-pointer font-sans text-base font-bold text-ink-900">
                    Vì sao STL lại bị trừ điểm?
                  </summary>
                  <p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
                    Đây là thiết kế của giải. Trong hệ thống này, STL (steal) được tính là cơ hội phòng ngự bị bỏ lỡ trước đó — không phải thành tích. Không phải lỗi gõ sai.
                  </p>
                </details>
                <details className="rounded-lg border-2 border-ink-200 bg-white p-3">
                  <summary className="cursor-pointer font-sans text-base font-bold text-ink-900">
                    MVP của trận được tính thế nào?
                  </summary>
                  <p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
                    Cầu thủ có MatchScore cao nhất giữa hai đội trong trận đó. Khi hòa, áp dụng chuỗi tiêu chí phụ: Nữ-first → W → PP → G → A → B.
                  </p>
                </details>
                <details className="rounded-lg border-2 border-ink-200 bg-white p-3">
                  <summary className="cursor-pointer font-sans text-base font-bold text-ink-900">
                    Female-first tiebreaker là gì?
                  </summary>
                  <p className="mt-2 font-sans text-base leading-relaxed text-ink-700">
                    Khi hai cầu thủ hòa điểm Score, cầu thủ nữ được xếp trên cầu thủ nam trước khi xét các tiêu chí phụ khác (W, PP, G, A, B).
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
