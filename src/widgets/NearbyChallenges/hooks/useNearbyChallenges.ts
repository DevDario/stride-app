import { useChallengeFeed } from '@screens/challenges/hooks/useChallenges';
import type { Challenge } from '@screens/challenges/types/challenges.types';
import { useMemo } from 'react';

import type { NearbyChallenge } from '../types';

const MAX_CHALLENGES = 6;

function byDistance(a: Challenge, b: Challenge): number {
  return (a.distanceFromUser ?? Infinity) - (b.distanceFromUser ?? Infinity);
}

function toNearbyChallenge(challenge: Challenge): NearbyChallenge {
  return {
    id: challenge.id,
    name: challenge.title,
    creatorUsername: challenge.creatorHandle,
    location: challenge.location ?? '',
    timeToBeat: challenge.timeGoal ?? '—',
    distance: `${challenge.distance}km`,
  };
}

/** Open (active or upcoming) challenges, closest first when location is known. */
export function useNearbyChallenges() {
  const { data, isPending } = useChallengeFeed();

  const challenges = useMemo(
    () =>
      data
        .filter((c) => c.status !== 'completed')
        .sort(byDistance)
        .slice(0, MAX_CHALLENGES)
        .map(toNearbyChallenge),
    [data]
  );

  return { data: challenges, isPending };
}
