// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { indexedDB } from 'fake-indexeddb';
import Tracker from '../Tracker';
import type { CachedPoint } from '@/lib/idb/db';

// fake-indexeddb/auto sets globalThis.indexedDB; assign explicitly for some test env quirks.
(globalThis as any).indexedDB = indexedDB;

const roster = [
  { player_id: 'g1', name: 'Green One',   team: 'green' as const },
  { player_id: 'g2', name: 'Green Two',   team: 'green' as const },
  { player_id: 'g3', name: 'Green Three', team: 'green' as const },
  { player_id: 'g4', name: 'Green Four',  team: 'green' as const },
  { player_id: 'g5', name: 'Green Five',  team: 'green' as const },
  { player_id: 'r1', name: 'Red One',     team: 'red' as const },
  { player_id: 'r2', name: 'Red Two',     team: 'red' as const },
  { player_id: 'r3', name: 'Red Three',   team: 'red' as const },
  { player_id: 'r4', name: 'Red Four',    team: 'red' as const },
  { player_id: 'r5', name: 'Red Five',    team: 'red' as const },
];

function renderTracker(overrides: Partial<React.ComponentProps<typeof Tracker>['initial']> = {}) {
  return render(
    <Tracker
      initial={{
        matchId: 1,
        weekNumber: 1,
        matchNumber: 1,
        date: '22/05/2026',
        greenScore: 0,
        redScore: 0,
        status: 'upcoming',
        roster,
        points: [] as CachedPoint[],
        ...overrides,
      }}
    />,
  );
}

async function startPoint(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /Bắt đầu điểm/ }));
  for (const p of ['Green One', 'Green Two', 'Green Three', 'Green Four', 'Green Five']) {
    await user.click(screen.getByRole('button', { name: p }));
  }
  for (const p of ['Red One', 'Red Two', 'Red Three', 'Red Four', 'Red Five']) {
    await user.click(screen.getByRole('button', { name: p }));
  }
  await user.click(screen.getByRole('button', { name: /Vào sân/ }));
}

describe('Tracker REVIEW_POINT flow', () => {
  beforeEach(() => {
    // Clear fake IDB between tests
    indexedDB.deleteDatabase('huc-tracker');
  });
  afterEach(cleanup);

  it('renders review screen after assisted goal commit', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    // Tap G on Green One to open GOAL_PROMPT
    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^G/ }));

    // GOAL_PROMPT shows; pick assister Green Two
    await user.click(screen.getByRole('button', { name: 'Green Two' }));

    // REVIEW_POINT visible
    expect(screen.getByText(/Điểm 1 · Vừa ghi/)).toBeInTheDocument();
    expect(screen.getByText('Hỗ trợ: Green Two')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Undo$/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeInTheDocument();
  });

  it('continue from review returns to IDLE with the point in history', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);
    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^G/ }));
    await user.click(screen.getByRole('button', { name: 'Green Two' }));

    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));

    expect(screen.getByText(/Bắt đầu điểm 2/)).toBeInTheDocument();
    expect(screen.getByText(/Lịch sử \(1\)/)).toBeInTheDocument();
    expect(screen.getByText(/Điểm 1/)).toBeInTheDocument();
  });

  it('undo from review restores ACTIVE_POINT with line preserved', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);
    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^G/ }));
    await user.click(screen.getByRole('button', { name: 'Green Two' }));

    await user.click(screen.getByRole('button', { name: /Undo$/ }));

    expect(screen.getByText(/Điểm 1 · Đang diễn/)).toBeInTheDocument();
    expect(screen.getByText('Green One')).toBeInTheDocument();
    expect(screen.getByText('Green Five')).toBeInTheDocument();
  });
});

describe('Tracker cooldown lock', () => {
  beforeEach(() => {
    indexedDB.deleteDatabase('huc-tracker');
  });
  afterEach(cleanup);

  it('silently ignores second D tap within 5s on same player', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    const dButton = within(greenOneRow).getByRole('button', { name: /^Dr/ });
    await user.click(dButton);
    // Tally should now read "Dr 1"
    expect(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ })).toBeInTheDocument();

    // Second rapid tap — should not increment
    await user.click(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ }));
    // Still 1
    expect(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ })).toBeInTheDocument();
    expect(within(greenOneRow).queryByRole('button', { name: /^Dr 2$/ })).toBeNull();
  });

  it('clears cooldown when undo is used and allows re-tap', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^Dr/ }));
    await user.click(screen.getByRole('button', { name: /Undo thao tác cuối/ }));
    // Tally clears
    expect(within(greenOneRow).getByRole('button', { name: /^Dr$/ })).toBeInTheDocument();

    // Re-tap should now succeed because undo cleared the lock
    await user.click(within(greenOneRow).getByRole('button', { name: /^Dr$/ }));
    expect(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ })).toBeInTheDocument();
  });
});

const rosterWithBench = [
  ...roster,
  { player_id: 'g6', name: 'Green Six', team: 'green' as const },
  { player_id: 'r6', name: 'Red Six',   team: 'red' as const },
];

describe('Tracker multi-step undo', () => {
  beforeEach(() => {
    indexedDB.deleteDatabase('huc-tracker');
  });
  afterEach(cleanup);

  it('undoes a substitution', async () => {
    const user = userEvent.setup();
    render(
      <Tracker
        initial={{
          matchId: 1,
          weekNumber: 1,
          matchNumber: 1,
          date: '22/05/2026',
          greenScore: 0,
          redScore: 0,
          status: 'upcoming',
          roster: rosterWithBench,
          points: [] as CachedPoint[],
        }}
      />,
    );
    await startPoint(user);

    // Sub Green One out, Green Six in
    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: '↔' }));
    await user.click(screen.getByRole('button', { name: 'Green Six' }));

    // Green Six should now be in the lineup, Green One gone
    expect(screen.queryByText('Green One')).toBeNull();
    expect(screen.getByText('Green Six')).toBeInTheDocument();

    // Undo the sub
    await user.click(screen.getByRole('button', { name: /Undo thao tác cuối/ }));

    // Green One back, Green Six gone from the active line
    expect(screen.getByText('Green One')).toBeInTheDocument();
    expect(screen.queryByText('Green Six')).toBeNull();
  });

  it('pulses subbed-in player name green and red on undo', async () => {
    const user = userEvent.setup();
    render(
      <Tracker
        initial={{
          matchId: 1,
          weekNumber: 1,
          matchNumber: 1,
          date: '22/05/2026',
          greenScore: 0,
          redScore: 0,
          status: 'upcoming',
          roster: rosterWithBench,
          points: [] as CachedPoint[],
        }}
      />,
    );
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: '↔' }));
    await user.click(screen.getByRole('button', { name: 'Green Six' }));

    // Green Six's name span should have huc-pulse-green
    const greenSixName = screen.getByText('Green Six');
    expect(greenSixName.className).toContain('huc-pulse-green');

    // Undo the sub
    await user.click(screen.getByRole('button', { name: /Undo thao tác cuối/ }));

    // Green Six is gone from the line (rolled back); Green One is restored
    expect(screen.queryByText('Green Six')).toBeNull();
    const greenOneName = screen.getByText('Green One');
    expect(greenOneName).toBeInTheDocument();
    // Restored player carries red pulse (signals undo)
    expect(greenOneName.className).toContain('huc-pulse-red');
  });

  it('multi-step undo peels events back to point start', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    const greenTwoRow = screen.getByText('Green Two').closest('div')!;

    // Stamp Dr on Green One
    await user.click(within(greenOneRow).getByRole('button', { name: /^Dr/ }));
    expect(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ })).toBeInTheDocument();

    // Stamp STL on Green Two
    await user.click(within(greenTwoRow).getByRole('button', { name: /^STL/ }));
    expect(within(greenTwoRow).getByRole('button', { name: /^STL 1$/ })).toBeInTheDocument();

    // Undo: should remove STL on Green Two
    await user.click(screen.getByRole('button', { name: /Undo thao tác cuối/ }));
    expect(within(greenTwoRow).getByRole('button', { name: /^STL$/ })).toBeInTheDocument();
    // Dr on Green One still present
    expect(within(greenOneRow).getByRole('button', { name: /^Dr 1$/ })).toBeInTheDocument();

    // Undo again: should remove Dr on Green One
    await user.click(screen.getByRole('button', { name: /Undo thao tác cuối/ }));
    expect(within(greenOneRow).getByRole('button', { name: /^Dr$/ })).toBeInTheDocument();
  });
});

describe('Tracker pulse classes', () => {
  beforeEach(() => {
    indexedDB.deleteDatabase('huc-tracker');
  });
  afterEach(cleanup);

  it('applies huc-pulse-green class on stamp', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    const dButton = within(greenOneRow).getByRole('button', { name: /^Dr/ });
    await user.click(dButton);
    const dAfter = within(greenOneRow).getByRole('button', { name: /^Dr 1$/ });
    expect(dAfter.className).toContain('huc-pulse-green');
  });

  it('applies huc-pulse-red class on undo', async () => {
    const user = userEvent.setup();
    renderTracker();
    await startPoint(user);

    const greenOneRow = screen.getByText('Green One').closest('div')!;
    await user.click(within(greenOneRow).getByRole('button', { name: /^Dr/ }));
    await user.click(screen.getByRole('button', { name: /Undo thao tác cuối/ }));
    const dCell = within(greenOneRow).getByRole('button', { name: /^Dr$/ });
    expect(dCell.className).toContain('huc-pulse-red');
  });
});
