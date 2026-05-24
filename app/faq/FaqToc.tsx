'use client';

import { useEffect, useRef, useState } from 'react';

const SECTIONS = [
    { id: 'the-thuc', label: 'Thể thức giải' },
    { id: 'luat', label: 'Luật chơi' },
    { id: 'tinh-diem', label: 'Tính điểm' },
    { id: 'xep-hang', label: 'Xếp hạng' },
    { id: 'cau-hoi', label: 'Câu hỏi thường gặp' },
];

function useActiveSection() {
    const [activeId, setActiveId] = useState<string>(SECTIONS[0].id);
    useEffect(() => {
        const observer = new IntersectionObserver(
            entries => {
                const intersecting = entries.filter(e => e.isIntersecting);
                if (intersecting.length === 0) return;
                const topmost = intersecting.reduce((a, b) =>
                    a.boundingClientRect.top < b.boundingClientRect.top ? a : b,
                );
                setActiveId(topmost.target.id);
            },
            { rootMargin: '-80px 0px -50% 0px', threshold: 0 },
        );
        for (const s of SECTIONS) {
            const el = document.getElementById(s.id);
            if (el) observer.observe(el);
        }
        return () => observer.disconnect();
    }, []);
    return activeId;
}

function linkClass(activeId: string, id: string) {
    return `block rounded-lg px-3 py-2 font-sans text-sm no-underline ${activeId === id
        ? 'bg-green-100 font-semibold text-green-800'
        : 'text-ink-700 hover:text-ink-900'
        }`;
}

export default function FaqToc() {
    const activeId = useActiveSection();
    return (
        <nav className="hidden md:block" aria-label="Mục lục">
            <div className="mb-2 font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                Mục lục
            </div>
            <ul className="space-y-1">
                {SECTIONS.map(s => (
                    <li key={s.id}>
                        <a href={`#${s.id}`} className={linkClass(activeId, s.id)}>
                            {s.label}
                        </a>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

export function FaqTocMobile() {
    const activeId = useActiveSection();
    const [sheetOpen, setSheetOpen] = useState(false);
    const dialogRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (sheetOpen) {
            dialogRef.current?.focus();
        }
    }, [sheetOpen]);

    return (
        <div className="sticky top-[68px] z-30 -mx-4 mb-4 bg-paper px-4 py-2 md:hidden">
            <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="flex w-full items-center justify-between rounded-lg border-2 border-ink-900 bg-white px-4 py-2.5 font-sans text-sm font-bold text-ink-900 shadow-[0_2px_0_var(--color-ink-900)]"
                aria-label="Mở mục lục"
            >
                <span>Mục lục</span>
                <span>▾</span>
            </button>

            {sheetOpen && (
                <div
                    ref={dialogRef}
                    className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 px-4"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="faq-toc-dialog-title"
                    onClick={() => setSheetOpen(false)}
                    onKeyDown={e => { if (e.key === 'Escape') setSheetOpen(false); }}
                    tabIndex={-1}
                >
                    <div
                        className="w-full max-w-sm rounded-2xl border-2 border-ink-900 bg-white p-4 shadow-[0_4px_0_var(--color-ink-900)]"
                        onClick={e => e.stopPropagation()}
                    >
                        <div id="faq-toc-dialog-title" className="mb-2 font-sans text-[12px] font-black uppercase tracking-wider text-ink-900">
                            Mục lục
                        </div>
                        <ul className="space-y-1">
                            {SECTIONS.map(s => (
                                <li key={s.id}>
                                    <a
                                        href={`#${s.id}`}
                                        onClick={() => setSheetOpen(false)}
                                        className={linkClass(activeId, s.id)}
                                    >
                                        {s.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <button
                            type="button"
                            onClick={() => setSheetOpen(false)}
                            className="mt-4 w-full rounded-lg border-2 border-ink-900 bg-ink-900 px-3 py-2 font-sans text-[11px] font-extrabold uppercase tracking-wider text-yellow-500"
                        >
                            Đóng
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
