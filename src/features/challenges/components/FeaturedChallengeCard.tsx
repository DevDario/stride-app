import { LandPlot, User } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ChallengeCardBackground } from './ChallengeCardBackground';
import { RouteSparkline } from './RouteSparkline';
import { Button } from '../../../components/Button';
import { Text } from '../../../components/Text';
import { palette } from '../../../theme/palette';
import { getMembershipAction } from '../hooks/useChallengeMembership';
import type { Challenge } from '../types/challenges.types';

// Figma "challenge [featured] card" (336:644), list inset 22 on each side.
const LIST_INSET = 22;
const ROUTE_INSET_X = 19.5;
const ROUTE_HEIGHT = 103;

interface FeaturedChallengeCardProps {
  challenge: Challenge;
  onPress: (challenge: Challenge) => void;
  onAccept: (challenge: Challenge) => void;
  isMembershipPending?: boolean;
}

export const FeaturedChallengeCard = React.memo(function FeaturedChallengeCard({
  challenge,
  onPress,
  onAccept,
  isMembershipPending = false,
}: FeaturedChallengeCardProps) {
  const { width: screenWidth } = useWindowDimensions();
  const action = getMembershipAction(challenge);
  const cardWidth = screenWidth - LIST_INSET * 2;
  const routeWidth = cardWidth - ROUTE_INSET_X * 2;

  return (
    <Pressable onPress={() => onPress(challenge)} style={styles.container}>
      <ChallengeCardBackground />

      <View style={styles.badgeRow}>
        <LandPlot
          size={22}
          color={palette.brand}
          strokeWidth={1.2}
          absoluteStrokeWidth
        />
        <View style={styles.badge}>
          <Text style={styles.badgeLabel}>FEATURED</Text>
        </View>
      </View>

      <View style={styles.route}>
        <RouteSparkline
          coordinates={challenge.routeCoordinates}
          width={routeWidth}
          height={ROUTE_HEIGHT}
          strokeWidth={4}
          color={palette.brand}
        />
      </View>

      <Text style={styles.title} numberOfLines={1}>
        {challenge.title}
      </Text>
      <Text style={styles.handle}>{challenge.creatorHandle}</Text>

      <View style={styles.statsRow}>
        <View style={styles.statDistance}>
          <Text style={styles.statValue}>{challenge.distance}Km</Text>
          <Text style={styles.statLabel}>Distance</Text>
        </View>
        <View style={styles.statTime}>
          <Text style={styles.statValue}>{challenge.timeGoal ?? '—'}</Text>
          <Text style={styles.statLabel}>Time Goal</Text>
        </View>
        <View>
          <View style={styles.runnersValue}>
            <User
              size={13}
              color={palette.muted}
              strokeWidth={1.2}
              absoluteStrokeWidth
            />
            <Text style={styles.statValue}>{challenge.participantCount}</Text>
          </View>
          <Text style={styles.statLabel}>Runners</Text>
        </View>
      </View>

      <Button
        title={action.title}
        variant={action.variant}
        disabled={action.disabled}
        loading={isMembershipPending}
        onPress={() => onAccept(challenge)}
        titleStyle={styles.buttonTitle}
        className='mt-[14px] mr-[1px]'
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    marginHorizontal: LIST_INSET,
    marginBottom: 8,
    paddingTop: 12,
    paddingBottom: 18,
    paddingHorizontal: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginLeft: -7,
  },
  badge: {
    width: 90,
    height: 20,
    borderRadius: 35,
    marginTop: 2,
    backgroundColor: palette.brand,
    justifyContent: 'center',
    paddingLeft: 14,
  },
  badgeLabel: {
    fontFamily: 'DaysOne_400Regular',
    fontSize: 10,
    color: palette.white,
  },
  route: {
    height: 139,
    marginTop: 7,
    marginHorizontal: -0.5,
    paddingTop: 8.5,
  },
  title: {
    fontFamily: 'DaysOne_400Regular',
    fontSize: 16,
    color: palette.ink,
    marginTop: 5,
  },
  handle: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 10,
    color: palette.muted,
    marginTop: 1,
  },
  statsRow: {
    flexDirection: 'row',
    marginTop: 10,
  },
  statDistance: {
    width: 57,
  },
  statTime: {
    width: 77,
  },
  runnersValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontFamily: 'DaysOne_400Regular',
    fontSize: 12,
    color: palette.ink,
  },
  statLabel: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 10,
    color: palette.muted,
    marginTop: 5,
  },
  buttonTitle: {
    fontSize: 14,
  },
});
