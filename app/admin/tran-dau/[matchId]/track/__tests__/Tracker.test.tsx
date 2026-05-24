// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { indexedDB } from 'fake-indexeddb';
import Tracker from '../Tracker';
import type { CachedPoint } from '@/lib/idb/db';

(globalThis as { indexedDB: IDBFactory }).indexedDB = indexedDB;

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
        date: '24/05/2026',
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

async function pickFullLine(user: ReturnType<typeof userEvent.setup>) {
  for (const p of roster) {
    await user.click(screen.getByRole('button', { name: p.name }));
  }
  await user.click(screen.getByRole('button', { name: /Vào sân/ }));
}

describe('Tracker IDLE → LINE_SELECT → ACTIVE_POINT', () => {
  beforeEach(() => { indexedDB.deleteDatabase('huc-tracker'); });
  afterEach(cleanup);

  it('start-point button transitions to LINE_SELECT, then takeField shows ACTIVE_POINT', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('button', { name: /Bắt đầu điểm 1/ }));

    expect(screen.getByText(/TURTLE · chọn 5/i)).toBeInTheDocument();
    expect(screen.getByText(/DRAGON · chọn 5/i)).toBeInTheDocument();

    await pickFullLine(user);

    expect(screen.getByText(/Điểm 1 · Đang diễn/)).toBeInTheDocument();
    // ActionBar buttons present
    expect(screen.getByRole('button', { name: 'SCORE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'TA' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'DR' })).toBeInTheDocument();
  });

  it('tile grid renders alpha-sorted player names', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('button', { name: /Bắt đầu điểm 1/ }));
    await pickFullLine(user);

    const tileNames = screen.getAllByTestId('tile-name').map(el => el.textContent);
    // Green tiles alpha-sorted: Five, Four, One, Three, Two
    expect(tileNames.slice(0, 5)).toEqual(['Green Five', 'Green Four', 'Green One', 'Green Three', 'Green Two']);
    // Red tiles alpha-sorted: Five, Four, One, Three, Two
    expect(tileNames.slice(5, 10)).toEqual(['Red Five', 'Red Four', 'Red One', 'Red Three', 'Red Two']);
  });
});

describe('Tracker SCORE flow → REVIEW_POINT', () => {
  beforeEach(() => { indexedDB.deleteDatabase('huc-tracker'); });
  afterEach(cleanup);

  it('SCORE → scorer → assist → lands on REVIEW_POINT with summary card', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('button', { name: /Bắt đầu điểm 1/ }));
    await pickFullLine(user);

    await user.click(screen.getByRole('button', { name: 'SCORE' }));
    expect(screen.getByText(/SCORE → ai ghi bàn\?/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Green Two/i }));
    expect(screen.getByText(/ai chuyền cuối\?/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Green One/i }));

    expect(screen.getByText(/Điểm 1 · Vừa ghi/)).toBeInTheDocument();
    // scorer name appears in the summary card like "Green Two (TURTLE)"
    expect(screen.getByText(/Green Two \(TURTLE\)/)).toBeInTheDocument();
    expect(screen.getByText(/Hỗ trợ: Green One/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /↶ Undo/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tiếp tục' })).toBeInTheDocument();
  });

  it('Tiếp tục from REVIEW_POINT returns to IDLE with updated score and history', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('button', { name: /Bắt đầu điểm 1/ }));
    await pickFullLine(user);

    await user.click(screen.getByRole('button', { name: 'SCORE' }));
    await user.click(screen.getByRole('button', { name: /Green Two/i }));
    await user.click(screen.getByRole('button', { name: /Green One/i }));

    await user.click(screen.getByRole('button', { name: 'Tiếp tục' }));

    expect(screen.getByText(/Bắt đầu điểm 2/)).toBeInTheDocument();
    expect(screen.getByText(/Lịch sử \(1\)/)).toBeInTheDocument();
    expect(screen.getByText(/Điểm 1/)).toBeInTheDocument();
    // Score header should show 1–0 (green scored)
    expect(screen.getByText(/1 – 0/)).toBeInTheDocument();
  });

  it('Undo from REVIEW_POINT restores ACTIVE_POINT with original line', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('button', { name: /Bắt đầu điểm 1/ }));
    await pickFullLine(user);

    await user.click(screen.getByRole('button', { name: 'SCORE' }));
    await user.click(screen.getByRole('button', { name: /Green Two/i }));
    await user.click(screen.getByRole('button', { name: /Green One/i }));

    await user.click(screen.getByRole('button', { name: /↶ Undo/ }));

    expect(screen.getByText(/Điểm 1 · Đang diễn/)).toBeInTheDocument();
    expect(screen.getAllByTestId('tile-name').some(el => el.textContent === 'Green Two')).toBe(true);
  });
});

describe('Tracker TA flow + undo button', () => {
  beforeEach(() => { indexedDB.deleteDatabase('huc-tracker'); });
  afterEach(cleanup);

  it('TA → thrower → defender shows dynamic undo button at bottom', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('button', { name: /Bắt đầu điểm 1/ }));
    await pickFullLine(user);

    await user.click(screen.getByRole('button', { name: 'TA' }));
    expect(screen.getByText(/TA → ai mất đĩa\?/i)).toBeInTheDocument();

    // pick thrower from green
    await user.click(screen.getByRole('button', { name: /Green Three/i }));
    expect(screen.getByText(/ai chặn được\?/i)).toBeInTheDocument();

    // pick blocker from red
    await user.click(screen.getByRole('button', { name: /Red One/i }));

    // no toast — dynamic undo button at bottom with label
    expect(screen.queryByRole('status')).toBeNull();
    const undoBtn = screen.getByRole('button', { name: /↶ Undo TA·Green Three \+ B·Red One/i });
    expect(undoBtn).toBeInTheDocument();
  });
});

describe('Tracker DR solo flow + undo button', () => {
  beforeEach(() => { indexedDB.deleteDatabase('huc-tracker'); });
  afterEach(cleanup);

  it('DR → tile shows dynamic undo button at bottom', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('button', { name: /Bắt đầu điểm 1/ }));
    await pickFullLine(user);

    await user.click(screen.getByRole('button', { name: 'DR' }));
    expect(screen.getByText(/DROP → ai làm rớt\?/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Green Four/i }));

    expect(screen.queryByRole('status')).toBeNull();
    const undoBtn = screen.getByRole('button', { name: /↶ Undo DR·Green Four/i });
    expect(undoBtn).toBeInTheDocument();
  });
});

describe('Tracker cancel mid-chain', () => {
  beforeEach(() => { indexedDB.deleteDatabase('huc-tracker'); });
  afterEach(cleanup);

  it('arming SCORE then tapping Huỷ returns chain to idle (no armed button visible)', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('button', { name: /Bắt đầu điểm 1/ }));
    await pickFullLine(user);

    await user.click(screen.getByRole('button', { name: 'SCORE' }));
    // ChainSubtitle visible, cancel button present
    expect(screen.getByText(/SCORE → ai ghi bàn\?/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /✕ Huỷ/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /✕ Huỷ/ }));

    // ChainSubtitle gone, Huỷ button gone, all ActionBar buttons back to unarmed
    expect(screen.queryByText(/SCORE → ai ghi bàn\?/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /✕ Huỷ/ })).toBeNull();
    // SCORE button still exists in ActionBar, data-armed should be false
    const scoreBtn = screen.getByRole('button', { name: 'SCORE' });
    expect(scoreBtn).toBeInTheDocument();
    expect(scoreBtn.getAttribute('data-armed')).toBe('false');
  });
});

describe('Tracker wrong-team tap ignored during assist step', () => {
  beforeEach(() => { indexedDB.deleteDatabase('huc-tracker'); });
  afterEach(cleanup);

  it('tapping a DRAGON tile during assist step is ignored, chain stays on pick_assist', async () => {
    const user = userEvent.setup();
    renderTracker();

    await user.click(screen.getByRole('button', { name: /Bắt đầu điểm 1/ }));
    await pickFullLine(user);

    await user.click(screen.getByRole('button', { name: 'SCORE' }));
    // pick green scorer
    await user.click(screen.getByRole('button', { name: /Green Two/i }));

    // verify we're on assist step
    expect(screen.getByText(/ai chuyền cuối\?/i)).toBeInTheDocument();

    // tap a red tile — should be ignored (chain.step stays pick_assist)
    await user.click(screen.getByRole('button', { name: /Red One/i }));

    // still on assist step, no REVIEW screen
    expect(screen.getByText(/ai chuyền cuối\?/i)).toBeInTheDocument();
    expect(screen.queryByText(/Điểm 1 · Vừa ghi/)).toBeNull();
  });
});
