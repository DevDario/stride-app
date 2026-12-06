import { Button } from '@components/Button';
import {
  CHALLENGE_CARD_HEIGHT,
  ChallengeCard,
} from '@components/ChallengeCard';
import { Spinner } from '@components/Spinner';
import { Text } from '@components/Text';
import { useRouter } from 'expo-router';
import { SearchAlert } from 'lucide-react-native';
import { FlatList, View } from 'react-native';
import { useTheme } from 'src/theme/ThemeProvider';

import { useNearbyChallenges } from '../hooks/useNearbyChallenges';

function ChallengesEmptyState() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View
      className='items-center justify-center'
      style={{ minHeight: CHALLENGE_CARD_HEIGHT }}
    >
      <SearchAlert size={48} color={colors.textSecondary} strokeWidth={1.5} />
      <Text variant='title-sm' style={{ color: colors.textSecondary }}>
        No challenges yet
      </Text>
      <Text
        variant='body-sm'
        className='text-neutral-400 text-center mt-1 mb-4'
      >
        Look in other areas or start your own
      </Text>
      <Button
        variant='primary'
        className='mt-3'
        title='See in other areas'
        onPress={() => router.push('/(tabs)/map')}
      />
    </View>
  );
}

export default function NearbyChallenges() {
  const router = useRouter();
  const { data: challenges, isPending } = useNearbyChallenges();

  if (isPending) {
    return (
      <View
        style={{ height: CHALLENGE_CARD_HEIGHT }}
        className='items-center justify-center'
      >
        <Spinner />
      </View>
    );
  }

  if (!challenges?.length) {
    return (
      <View className='justify-center'>
        <ChallengesEmptyState />
      </View>
    );
  }

  return (
    <View style={{ height: CHALLENGE_CARD_HEIGHT }}>
      <FlatList
        data={challenges}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ChallengeCard
            challenge={item}
            onPress={() => router.push('/(tabs)/challenges')}
          />
        )}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 9, paddingLeft: 0 }}
      />
    </View>
  );
}
