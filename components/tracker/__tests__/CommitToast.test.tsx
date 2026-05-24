// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommitToast } from '@/components/tracker/CommitToast';

afterEach(cleanup);

describe('CommitToast', () => {
  it('renders the toast body', () => {
    render(<CommitToast tone="ta" body="✓ TA · Sáu · B: Quang" onUndo={() => {}} onDismiss={() => {}} />);
    expect(screen.getByText('✓ TA · Sáu · B: Quang')).toBeInTheDocument();
  });

  it('auto-dismisses after 3 seconds', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<CommitToast tone="dr" body="✓ DR · Billy" onUndo={() => {}} onDismiss={onDismiss} />);
    expect(onDismiss).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3000);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('fires onUndo when Undo button clicked', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onUndo = vi.fn();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<CommitToast tone="st" body="✓ ST · Khôi" onUndo={onUndo} onDismiss={() => {}} />);
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(onUndo).toHaveBeenCalled();
    vi.useRealTimers();
  });

  it('renders a countdown progress bar', () => {
    render(<CommitToast tone="ta" body="..." onUndo={() => {}} onDismiss={() => {}} />);
    const bar = document.querySelector('[aria-hidden="true"]');
    expect(bar).not.toBeNull();
    expect(bar?.getAttribute('style')).toContain('huc-toast-countdown');
  });
});
