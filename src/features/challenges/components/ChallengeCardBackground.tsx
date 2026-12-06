import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

import { palette } from '../../../theme/palette';

/** Figma card fill: vertical #F8F8F8 → #F5F5F5, 19 px corners. */
export function ChallengeCardBackground() {
  return (
    <LinearGradient
      colors={[palette.cardTop, palette.cardBottom]}
      style={styles.fill}
      pointerEvents='none'
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 19,
  },
});
