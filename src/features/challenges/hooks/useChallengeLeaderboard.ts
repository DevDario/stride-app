import { useQuery } from '@tanstack/react-query';

import { fetchChallengeLeaderboard } from '../api/fetchChallenges';

export function useChallengeLeaderboard(challengeId: string | null) {
  return useQuery({
    queryKey: ['challengeLeaderboard', challengeId],
    queryFn: () => fetchChallengeLeaderboard(challengeId!),
    enabled: Boolean(challengeId),
    staleTime: 60 * 1000,
  });
}
