// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TileGrid } from '@/components/tracker/TileGrid';

afterEach(cleanup);

const roster = [
  { player_id: 'p1', name: 'Tuất' },
  { player_id: 'p2', name: 'Billy' },
  { player_id: 'p3', name: 'Khôi' },
];

describe('TileGrid', () => {
  it('renders tiles in the order of the line prop (no internal sort)', () => {
    render(
      <TileGrid
        team="green"
        line={['p1', 'p2', 'p3']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set()}
        showSkip={false}
        onTap={() => {}}
        onLongPress={() => {}}
      />,
    );
    const labels = screen.getAllByTestId('tile-name').map(el => el.textContent);
    expect(labels).toEqual(['Tuất', 'Billy', 'Khôi']);
  });

  it('marks the selected pid', () => {
    render(
      <TileGrid
        team="green"
        line={['p1', 'p2']}
        roster={roster}
        selected="p2"
        dim={false}
        subbedIn={new Set()}
        showSkip={false}
        onTap={() => {}}
        onLongPress={() => {}}
      />,
    );
    const billy = screen.getByRole('button', { name: /Billy/ });
    expect(billy).toHaveAttribute('data-selected', 'true');
  });

  it('renders sub-in badge for pids in subbedIn set', () => {
    render(
      <TileGrid
        team="green"
        line={['p1', 'p2']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set(['p2'])}
        showSkip={false}
        onTap={() => {}}
        onLongPress={() => {}}
      />,
    );
    expect(screen.getByTestId('subbed-in-p2')).toBeInTheDocument();
    expect(screen.queryByTestId('subbed-in-p1')).not.toBeInTheDocument();
  });

  it('renders SKIP tile when showSkip=true', () => {
    render(
      <TileGrid
        team="green"
        line={['p1']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set()}
        showSkip
        skipLabel="SKIP (no A)"
        onTap={() => {}}
        onSkip={() => {}}
        onLongPress={() => {}}
      />,
    );
    expect(screen.getByRole('button', { name: 'SKIP (no A)' })).toBeInTheDocument();
  });

  it('fires onTap when a tile is clicked', async () => {
    const onTap = vi.fn();
    const user = userEvent.setup();
    render(
      <TileGrid
        team="green"
        line={['p1']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set()}
        showSkip={false}
        onTap={onTap}
        onLongPress={() => {}}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Tuất/ }));
    expect(onTap).toHaveBeenCalledWith('p1');
  });

  it('fires onLongPress when a tile receives a >= 500ms pointer hold', () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    render(
      <TileGrid
        team="green"
        line={['p1']}
        roster={roster}
        selected={null}
        dim={false}
        subbedIn={new Set()}
        showSkip={false}
        onTap={() => {}}
        onLongPress={onLongPress}
      />,
    );
    const btn = screen.getByRole('button', { name: /Tuất/ });
    fireEvent.pointerDown(btn);
    vi.advanceTimersByTime(550);
    fireEvent.pointerUp(btn);
    expect(onLongPress).toHaveBeenCalledWith('p1');
    vi.useRealTimers();
  });
});
