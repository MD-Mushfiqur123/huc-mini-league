// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import FaqToc from '../FaqToc';

afterEach(cleanup);

const SECTION_IDS = ['the-thuc', 'luat', 'tinh-diem', 'xep-hang', 'cau-hoi'];

describe('FaqToc', () => {
  it('renders one anchor link per section id', () => {
    render(<FaqToc />);
    const links = screen.getAllByRole('link');
    const hrefs = links.map(a => a.getAttribute('href'));
    for (const id of SECTION_IDS) {
      expect(hrefs).toContain(`#${id}`);
    }
  });
});
