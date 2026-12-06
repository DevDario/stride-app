import { useUser } from '@clerk/expo';
import { useLastKnownLocation } from '@hooks/useLastKnownLocation';
import { useQuery } from '@tanstack/react-query';
import { distanceKm } from '@utils/geo';
import { useMemo } from 'react';

import { fetchChallenges } from '../api/fetchChallenges';
import type { Challenge, ChallengeFilter } from '../types/challenges.types';

/** Scoped per user: `isJoined` depends on who is signed in. */
export function challengesQueryKey(userId: string | undefined) {
  return ['challenges', userId] as const;
}

function filterChallenges(
  challenges: Challenge[],
  filter: ChallengeFilter,
  userId: string | undefined
): Challenge[] {
  switch (filter) {
    case 'all':
      return challenges;
    case 'nearby':
      return challenges
        .filter((c) => c.distanceFromUser !== null)
        .sort(
          (a, b) =>
            (a.distanceFromUser ?? Infinity) - (b.distanceFromUser ?? Infinity)
        );
    case 'endingSoon':
      return challenges
        .filter((c) => c.endsAt)
        .sort(
          (a, b) =>
            new Date(a.endsAt!).getTime() - new Date(b.endsAt!).getTime()
        );
    case 'myCreated':
      return challenges.filter((c) => c.creatorId === userId);
    case 'mostPopular':
      return [...challenges].sort(
        (a, b) => b.participantCount - a.participantCount
      );
    default:
      return challenges;
  }
}

/**
 * The shared challenges query (screen, Home widget and map all read it),
 * with `distanceFromUser` filled in once the user's location is known.
 */
export function useChallengeFeed() {
  const { user } = useUser();
  const location = useLastKnownLocation();
  const query = useQuery({
    queryKey: challengesQueryKey(user?.id),
    queryFn: fetchChallenges,
    enabled: Boolean(user?.id),
    staleTime: 5 * 60 * 1000,
  });

  const challenges = useMemo<Challenge[]>(() => {
    const rows = query.data ?? [];
    if (!location) return rows;
    return rows.map((c) => {
      const start = c.routeCoordinates[0];
      return start
        ? { ...c, distanceFromUser: distanceKm(location, start) }
        : c;
    });
  }, [query.data, location]);

  return { ...query, data: challenges };
}

export function useChallenges(filter: ChallengeFilter) {
  const { user } = useUser();
  const query = useChallengeFeed();
  const all = query.data;
  const featured = all.find((c) => c.isFeatured);
  const rest = filterChallenges(
    featured ? all.filter((c) => c.id !== featured.id) : all,
    filter,
    user?.id
  );
  const filtered = featured ? [featured, ...rest] : rest;

  return {
    ...query,
    all,
    data: filtered,
    featured,
  };
}
