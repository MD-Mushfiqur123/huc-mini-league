// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ActivePoint from '../ActivePoint';

afterEach(cleanup);

const roster = [
  { player_id: 'g1', name: 'Billy',  team: 'green' as const },
  { player_id: 'g2', name: 'Giang',  team: 'green' as const },
  { player_id: 'g3', name: 'Khôi',   team: 'green' as const },
  { player_id: 'g4', name: 'Quang',  team: 'green' as const },
  { player_id: 'g5', name: 'Sơn',    team: 'green' as const },
  { player_id: 'r1', name: 'Bảy',    team: 'red'   as const },
  { player_id: 'r2', name: 'Chín',   team: 'red'   as const },
  { player_id: 'r3', name: 'Gầu',    team: 'red'   as const },
  { player_id: 'r4', name: 'Sáu',    team: 'red'   as const },
  { player_id: 'r5', name: 'Tái',    team: 'red'   as const },
];

function renderActivePoint(overrides: Partial<React.ComponentProps<typeof ActivePoint>> = {}) {
  const onCommit = vi.fn();
  const onStampOnly = vi.fn();
  const onSub = vi.fn();
  render(
    <ActivePoint
      pointNumber={1}
      greenScore={0}
      redScore={0}
      lineGreen={['g1', 'g2', 'g3', 'g4', 'g5']}
      lineRed={['r1', 'r2', 'r3', 'r4', 'r5']}
      participantsGreen={['g1', 'g2', 'g3', 'g4', 'g5']}
      participantsRed={['r1', 'r2', 'r3', 'r4', 'r5']}
      tallies={{}}
      roster={roster}
      onCommit={onCommit}
      onStampOnly={onStampOnly}
      onSub={onSub}
      eventStack={[]}
      onUndoLast={() => {}}
      {...overrides}
    />,
  );
  return { onCommit, onStampOnly, onSub };
}

describe('ActivePoint — SCORE flow', () => {
  it('SCORE → scorer → assist commits a goal payload', async () => {
    const user = userEvent.setup();
    const { onCommit } = renderActivePoint();

    await user.click(screen.getByRole('button', { name: 'SCORE' }));
    await user.click(screen.getByRole('button', { name: /Giang/ }));
    await user.click(screen.getByRole('button', { name: /Khôi/ }));

    expect(onCommit).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'goal', scorer: 'g2', scorerTeam: 'green', assist: 'g3' }),
    );
  });

  it('SCORE → scorer → SKIP commits a goal with no assist', async () => {
    const user = userEvent.setup();
    const { onCommit } = renderActivePoint();

    await user.click(screen.getByRole('button', { name: 'SCORE' }));
    await user.click(screen.getByRole('button', { name: /Giang/ }));
    await user.click(screen.getByRole('button', { name: /SKIP/ }));

    expect(onCommit).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'goal', scorer: 'g2', scorerTeam: 'green', assist: null }),
    );
  });
});

describe('ActivePoint — TA flow', () => {
  it('TA → thrower → defender fires onStampOnly with turnover payload', async () => {
    const user = userEvent.setup();
    const { onStampOnly } = renderActivePoint();

    await user.click(screen.getByRole('button', { name: 'TA' }));
    await user.click(screen.getByRole('button', { name: /Sáu/ }));
    await user.click(screen.getByRole('button', { name: /Billy/ }));

    expect(onStampOnly).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'turnover', thrower: 'r4', throwerTeam: 'red', defender: 'g1' }),
      expect.any(Function),
    );
  });
});
