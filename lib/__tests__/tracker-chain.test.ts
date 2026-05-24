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
