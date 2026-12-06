import { FlatList, StyleSheet, View } from 'react-native';

import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { Screen } from '../../../components/Screen';
import { Spinner } from '../../../components/Spinner';
import { Text } from '../../../components/Text';
import { palette } from '../../../theme/palette';
import { ChallengeDetailSheet } from '../components/ChallengeDetailSheet';
import { FilterChips } from '../components/FilterChips';
import { useChallengesViewModel } from '../hooks/useChallengesViewModel';

export function ChallengesScreen() {
  const {
    challenges,
    activeFilter,
    setActiveFilter,
    selectedChallenge,
    isSelectedMembershipPending,
    isError,
    sheetRef,
    handleAccept,
    handleViewRoute,
    handleSheetClose,
    handleRetry,
    renderItem,
    keyExtractor,
    isEmpty,
    isLoading,
  } = useChallengesViewModel();

  if (isLoading) {
    return (
      <Screen safeArea>
        <View style={styles.loadingContainer}>
          <Spinner />
        </View>
      </Screen>
    );
  }

  return (
    <Screen safeArea>
      <View style={styles.header}>
        <Text style={styles.title}>Challenges</Text>
        <Text style={styles.subtitle}>Find your next battle</Text>
      </View>

      <FilterChips activeFilter={activeFilter} onSelect={setActiveFilter} />

      {isError && isEmpty ? (
        <View style={styles.emptyContainer}>
          <EmptyState
            title="Couldn't load challenges"
            message='Check your connection and try again'
          />
          <Button title='Try Again' variant='ghost' onPress={handleRetry} />
        </View>
      ) : isEmpty ? (
        <View style={styles.emptyContainer}>
          <EmptyState
            title='No challenges found'
            message='Try a different filter or check back later'
          />
        </View>
      ) : (
        <FlatList
          data={challenges}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={5}
        />
      )}

      <ChallengeDetailSheet
        ref={sheetRef}
        challenge={selectedChallenge}
        onClose={handleSheetClose}
        onAccept={handleAccept}
        onViewRoute={handleViewRoute}
        isMembershipPending={isSelectedMembershipPending}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingHorizontal: 19,
    paddingTop: 6,
    paddingBottom: 18,
  },
  title: {
    fontFamily: 'DaysOne_400Regular',
    fontSize: 25,
    color: palette.ink,
  },
  subtitle: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 12,
    color: palette.ink,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    paddingBottom: 24,
  },
});
