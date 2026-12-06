import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { Text } from '../../../components/Text';
import { palette } from '../../../theme/palette';
import type { ChallengeFilter } from '../types/challenges.types';

// Figma "challenges types scroll": All is 76 wide, every other chip 99.
const FILTER_OPTIONS: { key: ChallengeFilter; label: string; width: number }[] =
  [
    { key: 'all', label: 'All', width: 76 },
    { key: 'nearby', label: 'Nearby', width: 99 },
    { key: 'endingSoon', label: 'Ending Soon', width: 99 },
    { key: 'mostPopular', label: 'Most Popular', width: 99 },
    { key: 'myCreated', label: 'My Created', width: 99 },
  ];

interface FilterChipsProps {
  activeFilter: ChallengeFilter;
  onSelect: (filter: ChallengeFilter) => void;
}

export function FilterChips({ activeFilter, onSelect }: FilterChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {FILTER_OPTIONS.map((option) => {
        const isActive = activeFilter === option.key;
        return (
          <Pressable
            key={option.key}
            onPress={() => onSelect(option.key)}
            accessibilityRole='button'
            accessibilityState={{ selected: isActive }}
            style={[
              styles.chip,
              {
                width: option.width,
                backgroundColor: isActive
                  ? palette.brand
                  : palette.chipBackground,
              },
            ]}
          >
            <Text
              style={[
                styles.label,
                { color: isActive ? palette.white : palette.chipText },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
    marginBottom: 18,
  },
  container: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 19,
  },
  chip: {
    height: 32,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: 'InstrumentSans_500Medium',
    fontSize: 11,
    lineHeight: 17,
  },
});
