'use client';

import { useMemo, useReducer, useState } from 'react';
import { ActionBar } from '@/components/tracker/ActionBar';
import { TileGrid } from '@/components/tracker/TileGrid';
import { ChainSubtitle } from '@/components/tracker/ChainSubtitle';
import { SubPicker } from '@/components/tracker/SubPicker';
import { CommitToast } from '@/components/tracker/CommitToast';
import {
  advance,
  initialChain,
  type ChainAction,
  type ChainState,
  type ChainInput,
  type CommitPayload,
  type Team,
} from '@/lib/tracker-chain';
import type { Tally } from '@/lib/tracker-stamps';

type RosterEntry = { player_id: string; name: string; team: Team };

type ToastState = { tone: 'ta' | 'dr' | 'st'; body: string; undo: () => void } | null;

type Props = {
  pointNumber: number;
  greenScore: number;
  redScore: number;
  lineGreen: string[];
  lineRed: string[];
  participantsGreen: string[];
  participantsRed: string[];
  tallies: Record<string, Tally>;
  roster: readonly RosterEntry[];
  onCommit: (payload: CommitPayload) => void;
  onStampOnly: (payload: CommitPayload, registerUndo: (undo: () => void) => void) => void;
  onSub: (team: Team, outgoing: string, incoming: string) => void;
  eventStack: ReadonlyArray<unknown>;
  onUndoLast: () => void;
};

export default function ActivePoint(props: Props) {
  const [chain, dispatch] = useReducer(chainReducer, undefined, initialChain);
  const [subPicker, setSubPicker] = useState<{ pid: string; team: Team } | null>(null);
  const [subbedInGreen, setSubbedInGreen] = useState<Set<string>>(new Set());
  const [subbedInRed, setSubbedInRed] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<ToastState>(null);

  const armedAction: ChainAction | null = useMemo(() => actionForChain(chain), [chain]);
  const greenPool = useMemo(() => props.roster.filter(r => r.team === 'green'), [props.roster]);
  const redPool   = useMemo(() => props.roster.filter(r => r.team === 'red'),   [props.roster]);

  const apply = (input: ChainInput) => {
    const out = advance(chain, input);
    if (out.kind === 'invalid') return;
    if (out.kind === 'next') {
      dispatch({ chain: out.chain });
      return;
    }
    dispatch({ chain: out.chain });
    if (out.payload.kind === 'goal' || out.payload.kind === 'callahan') {
      props.onCommit(out.payload);
      return;
    }
    const tone: 'ta' | 'dr' | 'st' =
      out.payload.kind === 'turnover' ? 'ta'
      : out.payload.action === 'dr'   ? 'dr'
      : 'st';
    const body = describeStampPayload(out.payload, props.roster);
    let parentUndo: (() => void) | null = null;
    props.onStampOnly(out.payload, (undo) => { parentUndo = undo; });
    setToast({
      tone,
      body,
      undo: () => { parentUndo?.(); setToast(null); },
    });
  };

  const onActionTap = (action: ChainAction) => apply({ kind: 'arm', action });
  const onTileTap = (pid: string, team: Team) => apply({ kind: 'tile', pid, team });
  const onSkip = () => apply({ kind: 'skip' });
  const onBack = () => apply({ kind: 'back' });
  const onCancel = () => apply({ kind: 'cancel' });

  const onLongPress = (pid: string, team: Team) => {
    if (chain.step !== 'idle') return;
    setSubPicker({ pid, team });
  };

  const handleSubPick = (incoming: string) => {
    if (!subPicker) return;
    props.onSub(subPicker.team, subPicker.pid, incoming);
    if (subPicker.team === 'green') {
      const next = new Set(subbedInGreen); next.delete(subPicker.pid); next.add(incoming);
      setSubbedInGreen(next);
    } else {
      const next = new Set(subbedInRed); next.delete(subPicker.pid); next.add(incoming);
      setSubbedInRed(next);
    }
    setSubPicker(null);
  };

  const greenSelected = pickSelected(chain, 'green');
  const redSelected   = pickSelected(chain, 'red');
  const greenDim      = pickDim(chain, 'green');
  const redDim        = pickDim(chain, 'red');
  const showSkipGreen = pickShowSkip(chain, 'green');
  const showSkipRed   = pickShowSkip(chain, 'red');
  const skipLabel     = pickSkipLabel(chain);

  if (subPicker) {
    return (
      <div className="flex flex-col gap-3 px-4 py-5">
        <SubPicker
          team={subPicker.team}
          outgoingPid={subPicker.pid}
          roster={props.roster}
          currentLine={subPicker.team === 'green' ? props.lineGreen : props.lineRed}
          onPick={handleSubPick}
          onCancel={() => setSubPicker(null)}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-4 py-5">
      <ScoreHeader green={props.greenScore} red={props.redScore} pointNumber={props.pointNumber} />
      {toast && <CommitToast tone={toast.tone} body={toast.body} onUndo={toast.undo} onDismiss={() => setToast(null)} />}
      <ChainSubtitle chain={chain} roster={props.roster} />

      <div>
        <h4 className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-green-700 mb-1">TURTLE</h4>
        <TileGrid
          team="green"
          line={props.lineGreen}
          roster={greenPool}
          selected={greenSelected}
          dim={greenDim}
          subbedIn={subbedInGreen}
          showSkip={showSkipGreen}
          skipLabel={skipLabel}
          onTap={(pid) => onTileTap(pid, 'green')}
          onSkip={onSkip}
          onLongPress={(pid) => onLongPress(pid, 'green')}
        />
      </div>

      <ActionBar armed={armedAction} onAction={onActionTap} />

      <div>
        <h4 className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-red-500 mb-1">DRAGON</h4>
        <TileGrid
          team="red"
          line={props.lineRed}
          roster={redPool}
          selected={redSelected}
          dim={redDim}
          subbedIn={subbedInRed}
          showSkip={showSkipRed}
          skipLabel={skipLabel}
          onTap={(pid) => onTileTap(pid, 'red')}
          onSkip={onSkip}
          onLongPress={(pid) => onLongPress(pid, 'red')}
        />
      </div>

      {chain.step === 'idle' && props.eventStack.length > 0 && (
        <button
          type="button"
          onClick={props.onUndoLast}
          className="rounded-lg border-2 border-ink-900 bg-white px-3 py-2 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-900"
        >
          ↶ Undo thao tác cuối
        </button>
      )}

      {chain.step !== 'idle' && (
        <div className="flex gap-2">
          {canBack(chain) && (
            <button type="button" onClick={onBack} className="flex-1 rounded-lg border-2 border-ink-900 bg-white px-3 py-2 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-900">↶ Back</button>
          )}
          <button type="button" onClick={onCancel} className="flex-1 rounded-lg border-2 border-ink-900 bg-white px-3 py-2 font-sans text-[12px] font-extrabold uppercase tracking-wider text-ink-900">✕ Huỷ</button>
        </div>
      )}
    </div>
  );
}

function chainReducer(_prev: ChainState, action: { chain: ChainState }): ChainState {
  return action.chain;
}

function actionForChain(chain: ChainState): ChainAction | null {
  switch (chain.step) {
    case 'idle': return null;
    case 'pick_scorer': return chain.action;
    case 'pick_assist': return 'score';
    case 'pick_call_scorer':
    case 'pick_call_thrower': return 'cal';
    case 'pick_thrower':
    case 'pick_block': return 'ta';
    case 'pick_solo': return chain.action;
  }
}

function pickSelected(chain: ChainState, team: Team): string | null {
  if (chain.step === 'pick_assist' && chain.scorerTeam === team) return chain.scorer;
  if (chain.step === 'pick_call_thrower' && chain.scorerTeam === team) return chain.scorer;
  if (chain.step === 'pick_block' && chain.throwerTeam === team) return chain.thrower;
  return null;
}

function pickDim(chain: ChainState, team: Team): boolean {
  if (chain.step === 'idle') return true;
  if (chain.step === 'pick_assist') return chain.scorerTeam !== team;
  if (chain.step === 'pick_call_thrower') return chain.scorerTeam === team;
  if (chain.step === 'pick_block') return chain.throwerTeam === team;
  return false;
}

function pickShowSkip(chain: ChainState, team: Team): boolean {
  if (chain.step === 'pick_assist') return chain.scorerTeam === team;
  if (chain.step === 'pick_block') return chain.throwerTeam !== team;
  return false;
}

function pickSkipLabel(chain: ChainState): string | undefined {
  if (chain.step === 'pick_assist') return 'SKIP (no A)';
  if (chain.step === 'pick_block') return 'SKIP (no B)';
  return undefined;
}

function canBack(chain: ChainState): boolean {
  return chain.step === 'pick_assist'
      || chain.step === 'pick_call_thrower'
      || chain.step === 'pick_block';
}

function describeStampPayload(payload: CommitPayload, roster: readonly RosterEntry[]): string {
  const nameOf = (pid: string) => roster.find(r => r.player_id === pid)?.name ?? pid;
  if (payload.kind === 'turnover') {
    return payload.defender
      ? `✓ TA · ${nameOf(payload.thrower)} · B: ${nameOf(payload.defender)}`
      : `✓ TA · ${nameOf(payload.thrower)} (no B)`;
  }
  if (payload.kind === 'solo') {
    return payload.action === 'dr'
      ? `✓ DR · ${nameOf(payload.pid)}`
      : `✓ ST · ${nameOf(payload.pid)}`;
  }
  return '';
}

function ScoreHeader({ green, red, pointNumber }: { green: number; red: number; pointNumber: number }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between rounded-xl border-2 border-ink-900 bg-yellow-500 px-4 py-3 shadow-[0_2px_0_var(--color-ink-900)]">
        <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">TURTLE</span>
        <span className="font-num text-3xl font-black italic">{green} – {red}</span>
        <span className="font-sans text-[10px] font-extrabold uppercase tracking-wider text-ink-900">DRAGON</span>
      </div>
      <div className="font-sans text-[11px] font-extrabold uppercase tracking-wider text-ink-500 text-center">
        Điểm {pointNumber} · Đang diễn
      </div>
    </div>
  );
}
