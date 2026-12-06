import { useUser } from '@clerk/expo';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { challengesQueryKey } from './useChallenges';
import {
  joinChallenge,
  leaveChallenge,
} from '../../../services/supabase/challenges';
import type { Challenge } from '../types/challenges.types';

export interface MembershipAction {
  title: string;
  variant: 'primary' | 'outline';
  disabled: boolean;
}

/** Join/leave button, using the Figma Button states (default, outline, disabled). */
export function getMembershipAction(challenge: Challenge): MembershipAction {
  if (challenge.isJoined) {
    return { title: 'Leave Challenge', variant: 'outline', disabled: false };
  }
  if (challenge.status === 'upcoming') {
    return { title: 'Not Open Yet', variant: 'primary', disabled: true };
  }
  if (challenge.status === 'completed') {
    return { title: 'Challenge Ended', variant: 'primary', disabled: true };
  }
  return { title: 'Accept Challenge', variant: 'primary', disabled: false };
}

/** Joins or leaves a challenge, then refetches the list so counts stay true. */
export function useChallengeMembership() {
  const { user } = useUser();
  const queryClient = useQueryClient();
  const userId = user?.id;

  const mutation = useMutation({
    mutationFn: async (challenge: Challenge) => {
      if (!userId) throw new Error('Not signed in');
      if (challenge.isJoined) {
        await leaveChallenge(challenge.id, userId);
      } else {
        await joinChallenge(challenge.id, userId);
      }
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: challengesQueryKey(userId) }),
    onError: (_error, challenge) => {
      Alert.alert(
        challenge.isJoined
          ? "Couldn't leave challenge"
          : "Couldn't join challenge",
        'Check your connection and try again.'
      );
    },
  });

  return {
    toggleMembership: mutation.mutate,
    pendingChallengeId: mutation.isPending
      ? (mutation.variables?.id ?? null)
      : null,
  };
}
