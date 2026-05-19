'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { VI_WEEKDAYS, isDDMMYYYY } from '@/lib/date';

const VI_WEEKDAY_HEADERS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

function pad2(n: number): string { return String(n).padStart(2, '0'); }
function toDDMMYYYY(d: Date): string { return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`; }
function parseDDMMYYYYToUTC(s: string): Date {
  const [dd, mm, yyyy] = s.split('/').map(Number);
  return new Date(Date.UTC(yyyy, mm - 1, dd));
}

type Cell = { date: Date; inMonth: boolean; weekend: boolean };

function buildMonthGrid(viewYear: number, viewMonth0: number): Cell[] {
  const firstOfMonth = new Date(Date.UTC(viewYear, viewMonth0, 1));
  const dowMondayFirst = (firstOfMonth.getUTCDay() + 6) % 7;
  const gridStart = new Date(firstOfMonth);
  gridStart.setUTCDate(firstOfMonth.getUTCDate() - dowMondayFirst);

  const cells: Cell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart);
    d.setUTCDate(gridStart.getUTCDate() + i);
    const dow = d.getUTCDay();
    cells.push({
      date: d,
      inMonth: d.getUTCMonth() === viewMonth0,
      weekend: dow === 0 || dow === 6,
    });
  }
  return cells;
}

type DatePickerProps = {
  name?: string;
  defaultValue?: string;
  value?: string;
  onChange?: (next: string) => void;
  label?: string;
  minToday?: boolean;
};

export function DatePicker({ name, defaultValue, value: valueProp, onChange, label = 'NGÀY', minToday = true }: DatePickerProps) {
  const today = new Date();
  const todayMidnightUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const initial = defaultValue && isDDMMYYYY(defaultValue) ? defaultValue : (valueProp && isDDMMYYYY(valueProp) ? valueProp : '');
  const [internal, setInternal] = useState<string>(initial);
  const isControlled = valueProp !== undefined;
  const value = isControlled ? valueProp : internal;
  function setValue(next: string) {
    if (!isControlled) setInternal(next);
    onChange?.(next);
  }
  const [open, setOpen] = useState(false);

  const initialView = useMemo(() => {
    if (value) {
      const d = parseDDMMYYYYToUTC(value);
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    }
    return { y: today.getUTCFullYear(), m: today.getUTCMonth() };
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const [viewY, setViewY] = useState(initialView.y);
  const [viewM, setViewM] = useState(initialView.m);

  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const cells = buildMonthGrid(viewY, viewM);
  const monthLabel = `Tháng ${viewM + 1}, ${viewY}`;

  function shiftMonth(delta: number) {
    let y = viewY;
    let m = viewM + delta;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    setViewY(y); setViewM(m);
  }

  function isDisabled(cell: Cell) {
    return minToday && cell.date.getTime() < todayMidnightUtc;
  }
  function pick(cell: Cell) {
    if (isDisabled(cell)) return;
    const s = toDDMMYYYY(cell.date);
    setValue(s);
    setOpen(false);
  }

  const triggerLabel = value
    ? `${VI_WEEKDAYS[parseDDMMYYYYToUTC(value).getUTCDay()]}, ${value}`
    : 'Chọn ngày';

  return (
    <div className="flex flex-col gap-2" ref={wrapRef}>
      <label className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">
        {label}
      </label>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          className="flex w-full min-h-[50px] items-center justify-between rounded-xl border-2 border-ink-900 bg-white px-3.5 font-sans text-[15px] font-bold tracking-tight text-ink-900 shadow-[0_2px_0_var(--color-ink-900)] outline-none"
        >
          <span className={value ? '' : 'text-ink-300'}>{triggerLabel}</span>
          <span className="text-ink-500">▼</span>
        </button>

        {open && (
          <div className="absolute left-0 top-[58px] z-30 w-[300px] rounded-xl border-2 border-ink-900 bg-white p-3 shadow-[0_4px_0_var(--color-ink-900)]">
            <div className="mb-2 flex items-center justify-between font-sans text-[13px] font-extrabold text-ink-900">
              <button type="button" onClick={() => shiftMonth(-1)} className="cursor-pointer rounded-md px-2 py-1 hover:bg-ink-100">‹</button>
              <span>{monthLabel}</span>
              <button type="button" onClick={() => shiftMonth(1)} className="cursor-pointer rounded-md px-2 py-1 hover:bg-ink-100">›</button>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {VI_WEEKDAY_HEADERS.map((h, i) => (
                <div
                  key={h}
                  className={`flex aspect-square items-center justify-center font-sans text-[10px] font-extrabold uppercase tracking-wider ${
                    i >= 5 ? 'text-green-700' : 'text-ink-500'
                  }`}
                >
                  {h}
                </div>
              ))}
              {cells.map((c, i) => {
                const selected = value === toDDMMYYYY(c.date);
                const disabled = isDisabled(c);
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => pick(c)}
                    disabled={disabled}
                    className={`flex aspect-square items-center justify-center rounded-md font-num text-[12px] font-extrabold tabular-nums ${
                      disabled
                        ? 'cursor-not-allowed text-ink-200'
                        : selected
                        ? 'cursor-pointer bg-green-500 text-white border-2 border-ink-900 shadow-[0_2px_0_var(--color-ink-900)]'
                        : c.inMonth
                        ? c.weekend
                          ? 'cursor-pointer bg-green-100 text-ink-900 hover:bg-green-300'
                          : 'cursor-pointer text-ink-900 hover:bg-ink-100'
                        : 'cursor-pointer text-ink-300'
                    }`}
                  >
                    {c.date.getUTCDate()}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {name && <input type="hidden" name={name} value={value} />}
    </div>
  );
}
