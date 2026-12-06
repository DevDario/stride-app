import {
  listChallengeFeed,
  listChallengeLeaderboard,
  type ChallengeFeedRow,
  type ChallengeLeaderboardRow,
} from '../../../services/supabase/challenges';
import type { Json } from '../../../services/supabase/database.types';
import type {
  Challenge,
  ChallengeParticipant,
} from '../types/challenges.types';

function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

function isPosition(value: Json): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number'
  );
}

/** GeoJSON LineString → `[lng, lat][]`. Anything else yields an empty route. */
function toRouteCoordinates(geojson: Json | null): [number, number][] {
  if (!geojson || typeof geojson !== 'object' || Array.isArray(geojson)) {
    return [];
  }
  const { type, coordinates } = geojson;
  if (type !== 'LineString' || !Array.isArray(coordinates)) return [];

  return coordinates
    .filter(isPosition)
    .map(([lng, lat]) => [lng, lat] as [number, number]);
}

function toChallenge(row: ChallengeFeedRow): Challenge {
  const participantCount = row.participant_count ?? 0;

  return {
    id: row.id ?? '',
    title: row.title ?? '',
    creatorId: row.creator_id ?? '',
    creatorHandle: `@${row.creator_handle ?? 'runner'}`,
    description: row.description ?? undefined,
    distance: (row.distance_m ?? 0) / 1000,
    timeGoal: row.time_goal_sec ? formatDuration(row.time_goal_sec) : null,
    participantCount,
    location: row.area_name ?? undefined,
    isFeatured: row.is_featured ?? false,
    routeCoordinates: toRouteCoordinates(row.route_geojson),
    startsAt: row.starts_at ?? '',
    endsAt: row.ends_at ?? undefined,
    status: row.status ?? 'active',
    distanceFromUser: null,
    isJoined: row.is_joined ?? false,
    totalParticipants: participantCount,
  };
}

function toParticipant(row: ChallengeLeaderboardRow): ChallengeParticipant {
  return {
    id: row.user_id ?? '',
    handle: `@${row.handle ?? 'runner'}`,
    avatarUrl: row.avatar_url ?? undefined,
    time: row.time_sec ? formatDuration(row.time_sec) : undefined,
    isLeader: row.placement === 1,
  };
}

export async function fetchChallenges(): Promise<Challenge[]> {
  const rows = await listChallengeFeed();
  return rows.filter((row) => row.id).map(toChallenge);
}

export async function fetchChallengeLeaderboard(
  challengeId: string
): Promise<ChallengeParticipant[]> {
  const rows = await listChallengeLeaderboard(challengeId);
  return rows.map(toParticipant);
}
