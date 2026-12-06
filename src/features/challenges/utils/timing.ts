import type { Challenge } from '../types/challenges.types';

const DAY_MS = 1000 * 60 * 60 * 24;

function daysUntil(iso: string): number {
  return Math.max(
    0,
    Math.ceil((new Date(iso).getTime() - Date.now()) / DAY_MS)
  );
}

function formatDays(days: number): string {
  return `${days} ${days === 1 ? 'Day' : 'Days'}`;
}

/**
 * Label for the pill on a challenge row (Figma "challenge chip"):
 * days left while active, days until start when upcoming, "Ended" after.
 */
export function getTimingLabel(challenge: Challenge): string {
  if (challenge.status === 'completed') return 'Ended';
  if (challenge.status === 'upcoming') {
    return formatDays(daysUntil(challenge.startsAt));
  }
  return challenge.endsAt ? formatDays(daysUntil(challenge.endsAt)) : 'Active';
}
