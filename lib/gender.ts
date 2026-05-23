import type { Gender } from './leaderboard';

export function genderLabel(g: Gender): string {
  return g === 'female' ? 'Nữ' : 'Nam';
}

export function genderColorClass(g: Gender): string {
  return g === 'female' ? 'text-red-600' : 'text-ink-700';
}
