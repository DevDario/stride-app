import { LandPlot, MapPin, User } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ChallengeCardBackground } from './ChallengeCardBackground';
import { Text } from '../../../components/Text';
import { palette } from '../../../theme/palette';
import type { Challenge } from '../types/challenges.types';
import { getTimingLabel } from '../utils/timing';

interface ChallengeCardProps {
  challenge: Challenge;
  onPress: (challenge: Challenge) => void;
}

/** Figma "challenge chip" (335:611): 71 px row with icon tile and timing pill. */
export const ChallengeCard = React.memo(function ChallengeCard({
  challenge,
  onPress,
}: ChallengeCardProps) {
  const pillColor =
    challenge.status === 'upcoming' ? palette.slate : palette.brand;

  return (
    <Pressable onPress={() => onPress(challenge)} style={styles.container}>
      <ChallengeCardBackground />

      <View style={styles.tile}>
        <LandPlot
          size={24}
          color={palette.brand}
          strokeWidth={1.2}
          absoluteStrokeWidth
        />
      </View>

      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>
          {challenge.title}
        </Text>

        <View style={styles.metaRow}>
          <Text style={styles.meta}>
            {challenge.distance} km - {challenge.timeGoal ?? '—'} -{' '}
          </Text>
          <User
            size={10}
            color={palette.muted}
            strokeWidth={0.8}
            absoluteStrokeWidth
          />
          <Text style={styles.meta}> {challenge.participantCount}</Text>
        </View>

        {challenge.distanceFromUser !== null && (
          <View style={styles.distanceRow}>
            <MapPin
              size={9}
              color={palette.mutedStrong}
              strokeWidth={0.6}
              absoluteStrokeWidth
            />
            <Text style={styles.distance}>
              {challenge.distanceFromUser.toFixed(1)} km away
            </Text>
          </View>
        )}
      </View>

      <View style={[styles.pill, { backgroundColor: pillColor }]}>
        <Text style={styles.pillLabel}>{getTimingLabel(challenge)}</Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    height: 71,
    marginHorizontal: 22,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 11,
    paddingRight: 15,
  },
  tile: {
    width: 50,
    height: 50,
    borderRadius: 10,
    backgroundColor: palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    marginLeft: 9,
    alignSelf: 'flex-start',
    paddingTop: 13,
  },
  title: {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 14,
    color: palette.ink,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 2,
  },
  meta: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 10,
    color: palette.muted,
  },
  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  distance: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 10,
    color: palette.mutedStrong,
  },
  pill: {
    width: 52,
    height: 22,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillLabel: {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 10,
    color: palette.white,
  },
});
