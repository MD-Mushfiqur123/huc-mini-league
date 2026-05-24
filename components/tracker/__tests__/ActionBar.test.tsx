// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActionBar } from '@/components/tracker/ActionBar';

afterEach(cleanup);

describe('ActionBar', () => {
  it('renders 5 buttons in the canonical order', () => {
    render(<ActionBar armed={null} onAction={() => {}} />);
    const labels = screen.getAllByRole('button').map(b => b.textContent);
    expect(labels).toEqual(['SCORE', 'TA', 'DR', 'ST', 'Cal']);
  });

  it('marks the armed button with data-armed=true and the rest dim', () => {
    render(<ActionBar armed="score" onAction={() => {}} />);
    const score = screen.getByRole('button', { name: 'SCORE' });
    const ta    = screen.getByRole('button', { name: 'TA' });
    expect(score).toHaveAttribute('data-armed', 'true');
    expect(ta).toHaveAttribute('data-armed', 'false');
  });

  it('fires onAction with the correct action key', async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();
    render(<ActionBar armed={null} onAction={onAction} />);
    await user.click(screen.getByRole('button', { name: 'Cal' }));
    expect(onAction).toHaveBeenCalledWith('cal');
  });
});
