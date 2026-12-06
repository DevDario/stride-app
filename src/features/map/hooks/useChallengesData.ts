import { useChallengeFeed } from '@screens/challenges/hooks/useChallenges';
import { useMemo } from 'react';

import type { ChallengeMarker } from '../types/map.types';

/**
 * Markers for open challenges, placed at each route's start.
 * Reads the shared challenges query; `enabled` only gates what is returned,
 * so toggling the layer never refetches.
 */
export function useChallengesData(enabled: boolean) {
  const { data, isPending } = useChallengeFeed();

  const challenges = useMemo<ChallengeMarker[]>(() => {
    if (!enabled) return [];
    return data
      .filter((c) => c.status !== 'completed' && c.routeCoordinates.length > 0)
      .map((c) => ({
        id: c.id,
        name: c.title,
        coordinate: c.routeCoordinates[0],
      }));
  }, [data, enabled]);

  return { challenges, isLoading: enabled && isPending };
}
