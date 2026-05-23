import { SCORE_FORMULA } from '@/lib/scoring';

export default function ScoringExample() {
  return (
    <div className="my-4 rounded-xl border-2 border-ink-200 bg-white p-4 shadow-[0_2px_0_var(--color-ink-200)]">
      <div className="mb-2 font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
        Ví dụ
      </div>
      <p className="mb-3 font-sans text-sm leading-relaxed text-ink-700">
        Giả sử cầu thủ A có chỉ số mùa giải như sau:
        PD = 4, G = 3, A = 2, B = 1, TA = 2, D = 0, STL = 0, C = 0
      </p>
      <div className="space-y-1 font-mono text-sm leading-relaxed text-ink-900">
        <div>Score = {SCORE_FORMULA}</div>
        <div>      = (4 ÷ 2) + 3 + 2 + 1 − (2 + 0) ÷ 2 − 0 + 2·0</div>
        <div>      = 2 + 3 + 2 + 1 − 1 − 0 + 0</div>
        <div className="font-extrabold">      = 7</div>
      </div>
    </div>
  );
}
