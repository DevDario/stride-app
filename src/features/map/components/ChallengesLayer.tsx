import { Flag } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { Marker } from 'react-native-maps';

import { palette } from '../../../theme/palette';
import type { ChallengeMarker } from '../types/map.types';

interface ChallengesLayerProps {
  challenges: ChallengeMarker[];
}

/**
 * Figma "map-challenges-overlay" (151:1284): brand flag with the name below,
 * no background. That frame is a flattened image, so sizes are read off it.
 */
export function ChallengesLayer({ challenges }: ChallengesLayerProps) {
  return (
    <>
      {challenges.map((ch) => (
        <Marker
          key={ch.id}
          identifier={ch.id}
          coordinate={{
            latitude: ch.coordinate[1],
            longitude: ch.coordinate[0],
          }}
          anchor={{ x: 0.5, y: 1 }}
        >
          <View style={styles.marker}>
            <Flag
              size={18}
              color={palette.brand}
              strokeWidth={1.2}
              absoluteStrokeWidth
            />
            <Text style={styles.label} numberOfLines={1}>
              {ch.name}
            </Text>
          </View>
        </Marker>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  marker: {
    alignItems: 'center',
  },
  label: {
    marginTop: 1,
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 8,
    color: palette.brand,
  },
});
