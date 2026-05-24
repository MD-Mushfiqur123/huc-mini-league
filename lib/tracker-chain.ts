import type { StampEvent } from '@/lib/tracker-stamps';

export type Team = 'green' | 'red';

export type ChainAction = 'score' | 'ta' | 'dr' | 'st' | 'cal';

export type ChainState =
  | { step: 'idle' }
  | { step: 'pick_scorer'; action: 'score' }
  | { step: 'pick_assist'; scorer: string; scorerTeam: Team }
  | { step: 'pick_call_scorer' }
  | { step: 'pick_call_thrower'; scorer: string; scorerTeam: Team }
  | { step: 'pick_thrower' }
  | { step: 'pick_block'; thrower: string; throwerTeam: Team }
  | { step: 'pick_solo'; action: 'dr' | 'st' };

export type ChainInput =
  | { kind: 'arm'; action: ChainAction }
  | { kind: 'tile'; pid: string; team: Team }
  | { kind: 'skip' }
  | { kind: 'back' }
  | { kind: 'cancel' };

export type CommitPayload =
  | { kind: 'goal'; scorer: string; scorerTeam: Team; assist: string | null }
  | { kind: 'callahan'; scorer: string; scorerTeam: Team; thrower: string }
  | { kind: 'turnover'; thrower: string; throwerTeam: Team; defender: string | null }
  | { kind: 'solo'; action: 'dr' | 'st'; pid: string };

export type ChainOutcome =
  | { kind: 'next'; chain: ChainState }
  | { kind: 'commit'; payload: CommitPayload; chain: { step: 'idle' } }
  | { kind: 'invalid' };

export function initialChain(): ChainState {
  return { step: 'idle' };
}

export function advance(chain: ChainState, input: ChainInput): ChainOutcome {
  if (input.kind === 'arm') {
    if (chain.step !== 'idle') return { kind: 'invalid' };
    switch (input.action) {
      case 'score': return { kind: 'next', chain: { step: 'pick_scorer', action: 'score' } };
      case 'cal':   return { kind: 'next', chain: { step: 'pick_call_scorer' } };
      case 'ta':    return { kind: 'next', chain: { step: 'pick_thrower' } };
      case 'dr':    return { kind: 'next', chain: { step: 'pick_solo', action: 'dr' } };
      case 'st':    return { kind: 'next', chain: { step: 'pick_solo', action: 'st' } };
    }
  }

  if (input.kind === 'cancel') {
    return { kind: 'next', chain: { step: 'idle' } };
  }

  if (input.kind === 'tile') {
    if (chain.step === 'pick_scorer' && chain.action === 'score') {
      return {
        kind: 'next',
        chain: { step: 'pick_assist', scorer: input.pid, scorerTeam: input.team },
      };
    }
    if (chain.step === 'pick_assist') {
      if (input.team !== chain.scorerTeam) return { kind: 'invalid' };
      if (input.pid === chain.scorer) return { kind: 'invalid' };
      return {
        kind: 'commit',
        payload: { kind: 'goal', scorer: chain.scorer, scorerTeam: chain.scorerTeam, assist: input.pid },
        chain: { step: 'idle' },
      };
    }
    if (chain.step === 'pick_call_scorer') {
      return {
        kind: 'next',
        chain: { step: 'pick_call_thrower', scorer: input.pid, scorerTeam: input.team },
      };
    }
    if (chain.step === 'pick_call_thrower') {
      if (input.team === chain.scorerTeam) return { kind: 'invalid' };
      return {
        kind: 'commit',
        payload: { kind: 'callahan', scorer: chain.scorer, scorerTeam: chain.scorerTeam, thrower: input.pid },
        chain: { step: 'idle' },
      };
    }
    if (chain.step === 'pick_thrower') {
      return {
        kind: 'next',
        chain: { step: 'pick_block', thrower: input.pid, throwerTeam: input.team },
      };
    }
    if (chain.step === 'pick_block') {
      if (input.team === chain.throwerTeam) return { kind: 'invalid' };
      return {
        kind: 'commit',
        payload: { kind: 'turnover', thrower: chain.thrower, throwerTeam: chain.throwerTeam, defender: input.pid },
        chain: { step: 'idle' },
      };
    }
    if (chain.step === 'pick_solo') {
      return {
        kind: 'commit',
        payload: { kind: 'solo', action: chain.action, pid: input.pid },
        chain: { step: 'idle' },
      };
    }
  }

  if (input.kind === 'skip') {
    if (chain.step === 'pick_assist') {
      return {
        kind: 'commit',
        payload: { kind: 'goal', scorer: chain.scorer, scorerTeam: chain.scorerTeam, assist: null },
        chain: { step: 'idle' },
      };
    }
    if (chain.step === 'pick_block') {
      return {
        kind: 'commit',
        payload: { kind: 'turnover', thrower: chain.thrower, throwerTeam: chain.throwerTeam, defender: null },
        chain: { step: 'idle' },
      };
    }
    return { kind: 'invalid' };
  }

  if (input.kind === 'back') {
    if (chain.step === 'idle') return { kind: 'invalid' };
    if (chain.step === 'pick_assist') {
      return { kind: 'next', chain: { step: 'pick_scorer', action: 'score' } };
    }
    if (chain.step === 'pick_call_thrower') {
      return { kind: 'next', chain: { step: 'pick_call_scorer' } };
    }
    if (chain.step === 'pick_block') {
      return { kind: 'next', chain: { step: 'pick_thrower' } };
    }
    if (chain.step === 'pick_solo' || chain.step === 'pick_scorer' || chain.step === 'pick_call_scorer' || chain.step === 'pick_thrower') {
      return { kind: 'next', chain: { step: 'idle' } };
    }
    return { kind: 'invalid' };
  }

  return { kind: 'invalid' };
}

export function payloadToStamps(payload: CommitPayload): StampEvent[] {
  switch (payload.kind) {
    case 'goal': {
      const stamps: StampEvent[] = [{ pid: payload.scorer, key: 'g' }];
      if (payload.assist) stamps.push({ pid: payload.assist, key: 'a' });
      return stamps;
    }
    case 'callahan':
      return [
        { pid: payload.scorer, key: 'g' },
        { pid: payload.scorer, key: 'c' },
        { pid: payload.thrower, key: 'ta' },
      ];
    case 'turnover': {
      const stamps: StampEvent[] = [{ pid: payload.thrower, key: 'ta' }];
      if (payload.defender) stamps.push({ pid: payload.defender, key: 'b' });
      return stamps;
    }
    case 'solo':
      return [{ pid: payload.pid, key: payload.action === 'dr' ? 'd' : 'stl' }];
  }
}
