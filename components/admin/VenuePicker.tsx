'use client';

import { useState } from 'react';
import { VENUES, type Venue, DEFAULT_VENUE } from '@/lib/venues';

export function VenuePicker({ name, defaultValue }: { name: string; defaultValue?: string }) {
  const initial: Venue = (VENUES as readonly string[]).includes(defaultValue ?? '')
    ? (defaultValue as Venue)
    : DEFAULT_VENUE;
  const [selected, setSelected] = useState<Venue>(initial);

  return (
    <div className="flex flex-col gap-2">
      <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">
        SÂN
      </label>
      <div className="flex flex-wrap gap-2">
        {VENUES.map(v => {
          const active = v === selected;
          return (
            <button
              key={v}
              type="button"
              onClick={() => setSelected(v)}
              className={`cursor-pointer rounded-full border-2 border-ink-900 px-3.5 py-2 font-sans text-[12px] font-extrabold tracking-tight shadow-[0_2px_0_var(--color-ink-900)] ${
                active ? 'bg-green-500 text-white' : 'bg-white text-ink-900'
              }`}
            >
              {v}
            </button>
          );
        })}
      </div>
      <input type="hidden" name={name} value={selected} />
    </div>
  );
}
