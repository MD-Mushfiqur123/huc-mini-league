'use client';

import { useState } from 'react';

const PRESETS = ['15:00', '16:00', '17:00', '18:00', '19:00'] as const;
const HHMM_RE = /^\d{2}:\d{2}$/;

export function TimePicker({ name, defaultValue = '17:00' }: { name: string; defaultValue?: string }) {
  const [value, setValue] = useState<string>(
    HHMM_RE.test(defaultValue) ? defaultValue : '17:00',
  );

  return (
    <div className="flex flex-col gap-2">
      <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">
        GIỜ BẮT ĐẦU
      </label>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map(p => {
          const active = p === value;
          return (
            <button
              key={p}
              type="button"
              onClick={() => setValue(p)}
              className={`cursor-pointer rounded-full border-2 border-ink-900 px-3.5 py-2 font-num text-[12px] font-extrabold tracking-tight tabular-nums shadow-[0_2px_0_var(--color-ink-900)] ${
                active ? 'bg-green-500 text-white' : 'bg-white text-ink-900'
              }`}
            >
              {p}
            </button>
          );
        })}
      </div>
      <input
        type="time"
        value={value}
        onChange={e => setValue(e.target.value)}
        className="w-32 rounded-xl border-2 border-ink-900 bg-white px-3.5 py-2 font-num text-[13px] font-extrabold tracking-tight text-ink-900 shadow-[0_2px_0_var(--color-ink-900)] outline-none"
      />
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
