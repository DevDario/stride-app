import { Text } from '@components/Text';
import type { NearbyChallenge } from '@widgets/NearbyChallenges/types';
import { ArrowRight, MapPin } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { palette } from '../theme/palette';

export const CHALLENGE_CARD_WIDTH = 168;
export const CHALLENGE_CARD_HEIGHT = 159;

interface ChallengeCardProps {
  challenge: NearbyChallenge;
  onPress: (challenge: NearbyChallenge) => void;
}

/** Figma Home "Near by Challenges" card (83:491). */
export function ChallengeCard({ challenge, onPress }: ChallengeCardProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconTile}>
        <MapPin
          size={18}
          color={palette.white}
          strokeWidth={1.2}
          absoluteStrokeWidth
        />
      </View>

      <Text style={styles.title} numberOfLines={1}>
        {challenge.name}
      </Text>
      <View style={styles.metaRow}>
        <Text style={styles.handle} numberOfLines={1}>
          {challenge.creatorUsername}
        </Text>
        <Text style={styles.location} numberOfLines={1}>
          {challenge.location}
        </Text>
      </View>

      <View style={styles.timeRow}>
        <Text style={styles.time}>{challenge.timeToBeat}</Text>
        <Text style={styles.distance}>{challenge.distance}</Text>
      </View>

      <Pressable
        onPress={() => onPress(challenge)}
        accessibilityRole='button'
        style={styles.button}
      >
        <Text style={styles.buttonLabel}>Beat it</Text>
        <ArrowRight size={12} color={palette.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: CHALLENGE_CARD_WIDTH,
    height: CHALLENGE_CARD_HEIGHT,
    borderRadius: 17,
    backgroundColor: palette.cardTop,
    paddingTop: 15,
    paddingHorizontal: 19,
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: palette.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 3,
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 12,
    lineHeight: 17,
    color: palette.ink,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 5,
  },
  handle: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 8,
    lineHeight: 12,
    color: palette.caption,
  },
  location: {
    fontFamily: 'InstrumentSans_500Medium',
    fontSize: 8,
    lineHeight: 12,
    color: palette.caption,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
    marginTop: 8,
  },
  time: {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 22,
    lineHeight: 17,
    color: palette.ink,
  },
  distance: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 8,
    lineHeight: 12,
    color: palette.caption,
  },
  button: {
    position: 'absolute',
    left: 15,
    bottom: 13,
    width: 138,
    height: 27,
    borderRadius: 7,
    backgroundColor: palette.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  buttonLabel: {
    fontFamily: 'InstrumentSans_500Medium',
    fontSize: 8,
    lineHeight: 12,
    color: palette.white,
  },
});
