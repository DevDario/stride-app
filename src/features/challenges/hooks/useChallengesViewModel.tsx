import { useCallback, useMemo, useRef, useState } from 'react';
import type { ListRenderItem } from 'react-native';

import { useChallengeLeaderboard } from './useChallengeLeaderboard';
import { useChallengeMembership } from './useChallengeMembership';
import { useChallenges } from './useChallenges';
import { ChallengeCard } from '../components/ChallengeCard';
import type { ChallengeDetailSheetRef } from '../components/ChallengeDetailSheet';
import { FeaturedChallengeCard } from '../components/FeaturedChallengeCard';
import type { Challenge, ChallengeFilter } from '../types/challenges.types';

export function useChallengesViewModel() {
  const [activeFilter, setActiveFilter] = useState<ChallengeFilter>('all');
  const {
    data: challenges,
    all,
    isPending,
    isError,
    refetch,
  } = useChallenges(activeFilter);
  const { toggleMembership, pendingChallengeId } = useChallengeMembership();

  // Track the id, not the object, so the sheet follows refetched data.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { data: leaderboard } = useChallengeLeaderboard(selectedId);
  const sheetRef = useRef<ChallengeDetailSheetRef>(null);

  const selectedChallenge = useMemo<Challenge | null>(() => {
    const challenge = all.find((c) => c.id === selectedId);
    if (!challenge) return null;
    return { ...challenge, topParticipants: leaderboard ?? [] };
  }, [all, selectedId, leaderboard]);

  const handleChallengePress = useCallback((challenge: Challenge) => {
    setSelectedId(challenge.id);
    requestAnimationFrame(() => {
      sheetRef.current?.open();
    });
  }, []);

  const handleAccept = useCallback(
    (challenge: Challenge) => toggleMembership(challenge),
    [toggleMembership]
  );

  const handleViewRoute = useCallback((challenge: Challenge) => {
    console.log('[Challenge] View route:', challenge.id);
  }, []);

  const handleSheetClose = useCallback(() => {
    setSelectedId(null);
  }, []);

  const handleRetry = useCallback(() => {
    refetch();
  }, [refetch]);

  const renderItem: ListRenderItem<Challenge> = useCallback(
    ({ item }) => {
      if (item.isFeatured) {
        return (
          <FeaturedChallengeCard
            challenge={item}
            onPress={handleChallengePress}
            onAccept={handleAccept}
            isMembershipPending={pendingChallengeId === item.id}
          />
        );
      }
      return <ChallengeCard challenge={item} onPress={handleChallengePress} />;
    },
    [handleChallengePress, handleAccept, pendingChallengeId]
  );

  const keyExtractor = useCallback((item: Challenge) => item.id, []);

  const isEmpty = !challenges || challenges.length === 0;
  const isLoading = isPending && isEmpty;

  return {
    challenges,
    isPending,
    isError,
    activeFilter,
    setActiveFilter,
    selectedChallenge,
    isSelectedMembershipPending:
      selectedId !== null && pendingChallengeId === selectedId,
    sheetRef,
    handleAccept,
    handleViewRoute,
    handleSheetClose,
    handleRetry,
    renderItem,
    keyExtractor,
    isEmpty,
    isLoading,
  };
}
