// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import FaqPage from '../page';
import { SCORE_FORMULA } from '@/lib/scoring';

vi.mock('next/navigation', () => ({ usePathname: () => '/faq' }));
vi.mock('next/link', () => ({ default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => <a href={href} className={className}>{children}</a> }));
// eslint-disable-next-line @next/next/no-img-element
vi.mock('next/image', () => ({ default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} /> }));
vi.mock('@/lib/db', () => ({ getActiveSeason: () => null }));

afterEach(cleanup);

describe('FaqPage', () => {
  it('renders all five section ids', () => {
    const { container } = render(<FaqPage />);
    for (const id of ['the-thuc', 'luat', 'tinh-diem', 'xep-hang', 'cau-hoi']) {
      expect(container.querySelector(`section#${id}`)).not.toBeNull();
    }
  });

  it('renders SCORE_FORMULA from lib/scoring (drift guard)', () => {
    const { container } = render(<FaqPage />);
    expect(container.textContent).toContain(SCORE_FORMULA);
  });

  it('renders the canonical tiebreaker chain in order', () => {
    const { container } = render(<FaqPage />);
    const chain = container.querySelector('[data-tb-chain]');
    expect(chain).not.toBeNull();
    const text = chain!.textContent ?? '';
    const sequence = ['Score', 'Nữ-first', 'W', 'PP', '(G+A+B)', 'TA+Dr', 'A→Z'];
    let cursor = 0;
    for (const piece of sequence) {
      const found = text.indexOf(piece, cursor);
      expect(found, `expected "${piece}" after position ${cursor} in chain text "${text}"`).toBeGreaterThanOrEqual(0);
      cursor = found + piece.length;
    }
  });

  it('renders at least 3 FAQ details entries', () => {
    const { container } = render(<FaqPage />);
    const cauHoi = container.querySelector('section#cau-hoi');
    expect(cauHoi).not.toBeNull();
    expect(cauHoi!.querySelectorAll('details').length).toBeGreaterThanOrEqual(3);
  });
});
