'use client';

import { useState } from 'react';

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
