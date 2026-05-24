import { describe, it, expect } from 'vitest';
import { advance, initialChain, type ChainState } from '@/lib/tracker-chain';

describe('initialChain', () => {
  it('is { step: "idle" }', () => {
    expect(initialChain()).toEqual({ step: 'idle' });
  });
});

describe('advance — arm rejected when not idle', () => {
  it('rejects arm input from a non-idle step', () => {
    const armed: ChainState = { step: 'pick_scorer', action: 'score' };
    const out = advance(armed, { kind: 'arm', action: 'ta' });
    expect(out).toEqual({ kind: 'invalid' });
  });
});

describe('advance — cancel/back from idle', () => {
  it('cancel from idle is a no-op (stays idle)', () => {
    const out = advance({ step: 'idle' }, { kind: 'cancel' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });

  it('back from idle is invalid', () => {
    const out = advance({ step: 'idle' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'invalid' });
  });
});

describe('SCORE flow', () => {
  it('arms SCORE then picks a scorer (green)', () => {
    const armed = advance({ step: 'idle' }, { kind: 'arm', action: 'score' });
    expect(armed).toEqual({ kind: 'next', chain: { step: 'pick_scorer', action: 'score' } });

    const out = advance(armed.kind === 'next' ? armed.chain : { step: 'idle' },
      { kind: 'tile', pid: 'g3', team: 'green' });
    expect(out).toEqual({
      kind: 'next',
      chain: { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' },
    });
  });

  it('commits goal with an assist (teammate tap)', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'g1', team: 'green' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'goal', scorer: 'g3', scorerTeam: 'green', assist: 'g1' },
      chain: { step: 'idle' },
    });
  });

  it('rejects assist tap from the opposing team', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'r1', team: 'red' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('rejects assist tap on the scorer themselves', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'g3', team: 'green' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('commits goal with no assist on skip', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'skip' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'goal', scorer: 'g3', scorerTeam: 'green', assist: null },
      chain: { step: 'idle' },
    });
  });

  it('back from pick_assist rewinds to pick_scorer', () => {
    const chain: ChainState = { step: 'pick_assist', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'pick_scorer', action: 'score' } });
  });
});

describe('Cal flow', () => {
  it('arms Cal then picks a scorer (green)', () => {
    const out = advance({ step: 'pick_call_scorer' }, { kind: 'tile', pid: 'g3', team: 'green' });
    expect(out).toEqual({
      kind: 'next',
      chain: { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' },
    });
  });

  it('commits callahan when an opposing-team thrower is tapped', () => {
    const chain: ChainState = { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'r2', team: 'red' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'callahan', scorer: 'g3', scorerTeam: 'green', thrower: 'r2' },
      chain: { step: 'idle' },
    });
  });

  it('rejects thrower tap on the scoring team', () => {
    const chain: ChainState = { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'tile', pid: 'g1', team: 'green' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('rejects skip from pick_call_thrower (thrower is mandatory)', () => {
    const chain: ChainState = { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'skip' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('back from pick_call_thrower rewinds to pick_call_scorer', () => {
    const chain: ChainState = { step: 'pick_call_thrower', scorer: 'g3', scorerTeam: 'green' };
    const out = advance(chain, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'pick_call_scorer' } });
  });
});

describe('TA flow', () => {
  it('arms TA then picks a thrower (red)', () => {
    const out = advance({ step: 'pick_thrower' }, { kind: 'tile', pid: 'r4', team: 'red' });
    expect(out).toEqual({
      kind: 'next',
      chain: { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' },
    });
  });

  it('commits turnover with block credit (opposing tile)', () => {
    const chain: ChainState = { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' };
    const out = advance(chain, { kind: 'tile', pid: 'g2', team: 'green' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'turnover', thrower: 'r4', throwerTeam: 'red', defender: 'g2' },
      chain: { step: 'idle' },
    });
  });

  it(`rejects block tap from the thrower's own team`, () => {
    const chain: ChainState = { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' };
    const out = advance(chain, { kind: 'tile', pid: 'r1', team: 'red' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('commits turnover with no defender on skip', () => {
    const chain: ChainState = { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' };
    const out = advance(chain, { kind: 'skip' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'turnover', thrower: 'r4', throwerTeam: 'red', defender: null },
      chain: { step: 'idle' },
    });
  });

  it('back from pick_block rewinds to pick_thrower', () => {
    const chain: ChainState = { step: 'pick_block', thrower: 'r4', throwerTeam: 'red' };
    const out = advance(chain, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'pick_thrower' } });
  });
});

describe('DR / ST solo flow', () => {
  it('arms DR then commits on tile tap', () => {
    const armed = advance({ step: 'idle' }, { kind: 'arm', action: 'dr' });
    expect(armed).toEqual({ kind: 'next', chain: { step: 'pick_solo', action: 'dr' } });

    const out = advance({ step: 'pick_solo', action: 'dr' }, { kind: 'tile', pid: 'g1', team: 'green' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'solo', action: 'dr', pid: 'g1' },
      chain: { step: 'idle' },
    });
  });

  it('arms ST then commits on tile tap', () => {
    const out = advance({ step: 'pick_solo', action: 'st' }, { kind: 'tile', pid: 'r3', team: 'red' });
    expect(out).toEqual({
      kind: 'commit',
      payload: { kind: 'solo', action: 'st', pid: 'r3' },
      chain: { step: 'idle' },
    });
  });

  it('rejects skip from pick_solo', () => {
    const out = advance({ step: 'pick_solo', action: 'dr' }, { kind: 'skip' });
    expect(out).toEqual({ kind: 'invalid' });
  });

  it('back from pick_solo returns to idle (no prior step to rewind to)', () => {
    const out = advance({ step: 'pick_solo', action: 'dr' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });

  it('back from pick_scorer (step 1 of SCORE) returns to idle', () => {
    const out = advance({ step: 'pick_scorer', action: 'score' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });

  it('back from pick_call_scorer returns to idle', () => {
    const out = advance({ step: 'pick_call_scorer' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });

  it('back from pick_thrower (step 1 of TA) returns to idle', () => {
    const out = advance({ step: 'pick_thrower' }, { kind: 'back' });
    expect(out).toEqual({ kind: 'next', chain: { step: 'idle' } });
  });
});
