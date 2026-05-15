import Image from 'next/image';

export default function Footer() {
  const socials = [
    { id: 'facebook', label: 'Facebook', href: '#', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
    )},
    { id: 'youtube', label: 'YouTube', href: '#', icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>
    )},
  ];

  return (
    <footer className="mt-8 border-t border-ink-200 bg-paper">
      <div className="mx-auto flex max-w-[1240px] flex-col items-start gap-4 px-4 py-5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-6 md:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink-900 bg-green-500">
            <Image src="/assets/turtle-logo.svg" width={22} height={22} alt="" />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-display text-sm font-black italic tracking-tight text-ink-900">HUC<span className="text-green-500">.</span>5v5</span>
            <span className="font-sans text-[11px] font-medium text-ink-500">Hanoi Ultimate Club · Mini Hat League</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="mr-1 font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-500">Theo dõi</span>
          {socials.map(s => (
            <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="huc-social inline-flex items-center gap-1.5 rounded-full border-2 border-ink-900 bg-white px-3 py-1.5 pl-2.5 font-sans text-xs font-bold text-ink-900 no-underline shadow-[0_2px_0_var(--color-ink-900)]">
              {s.icon}{s.label}
            </a>
          ))}
        </div>
      </div>
      <div className="mx-auto flex max-w-[1240px] flex-col items-start gap-1 border-t border-dashed border-ink-200 px-4 pt-2.5 pb-5 font-sans text-[11px] font-medium text-ink-500 md:flex-row md:justify-between md:px-6">
        <span>© 2026 Hanoi Ultimate Club</span>
        <span>Làm bằng ♥ tại Hà Nội</span>
      </div>
    </footer>
  );
}
