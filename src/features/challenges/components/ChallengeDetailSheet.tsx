import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { ChevronDown, Crown, Medal } from 'lucide-react-native';
import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RouteSparkline } from './RouteSparkline';
import { Button } from '../../../components/Button';
import { Text } from '../../../components/Text';
import { palette } from '../../../theme/palette';
import { getMembershipAction } from '../hooks/useChallengeMembership';
import type {
  Challenge,
  ChallengeParticipant,
} from '../types/challenges.types';

// Figma "map-bottom-sheet" (163:1565): the challenge detail sheet.
const VISIBLE_RUNNERS = 3;
const DAY_MS = 1000 * 60 * 60 * 24;

interface ChallengeDetailSheetProps {
  challenge: Challenge | null;
  onClose: () => void;
  onAccept: (challenge: Challenge) => void;
  onViewRoute: (challenge: Challenge) => void;
  isMembershipPending?: boolean;
}

export interface ChallengeDetailSheetRef {
  open: () => void;
}

function formatDays(days: number): string {
  return `${days} day${days !== 1 ? 's' : ''}`;
}

/** Status pill text: [label, detail after the bullet]. */
function getStatus(challenge: Challenge): [string, string | null] {
  if (challenge.status === 'completed') return ['COMPLETED', null];
  if (challenge.status === 'upcoming') {
    const days = Math.max(
      0,
      Math.ceil((new Date(challenge.startsAt).getTime() - Date.now()) / DAY_MS)
    );
    return ['UPCOMING', `starts in ${formatDays(days)}`];
  }
  if (!challenge.endsAt) return ['ACTIVE', null];
  const days = Math.max(
    0,
    Math.floor((new Date(challenge.endsAt).getTime() - Date.now()) / DAY_MS)
  );
  return ['ACTIVE', `${formatDays(days)} left`];
}

/** "hh:mm:ss" → "in under N min". */
function getGoalCaption(timeGoal: string | null): string | null {
  if (!timeGoal) return null;
  const [hours, minutes, seconds] = timeGoal.split(':').map(Number);
  const totalMinutes = Math.ceil(hours * 60 + minutes + seconds / 60);
  return `in under ${totalMinutes} min`;
}

interface RunnerRowProps {
  participant: ChallengeParticipant;
  rank: number;
}

function RunnerRow({ participant, rank }: RunnerRowProps) {
  const RankIcon = rank === 1 ? Crown : Medal;
  const isLeader = Boolean(participant.isLeader);

  return (
    <View style={rowStyles.container}>
      <View style={rowStyles.tile}>
        <RankIcon
          size={18}
          color={palette.white}
          strokeWidth={1.2}
          absoluteStrokeWidth
        />
      </View>
      <Text style={rowStyles.handle} numberOfLines={1}>
        {participant.handle}
      </Text>
      {participant.time && (
        <Text
          style={[
            rowStyles.time,
            { color: isLeader ? palette.brand : palette.ink },
          ]}
        >
          {participant.time}
        </Text>
      )}
    </View>
  );
}

const rowStyles = StyleSheet.create({
  container: {
    height: 52,
    borderRadius: 10,
    backgroundColor: palette.cardTop,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 8,
    paddingRight: 14,
    marginBottom: 4,
  },
  tile: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: palette.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    flex: 1,
    marginLeft: 5,
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 10,
    lineHeight: 17,
    color: palette.ink,
  },
  time: {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 12,
    lineHeight: 17,
  },
});

export const ChallengeDetailSheet = forwardRef<
  ChallengeDetailSheetRef,
  ChallengeDetailSheetProps
>(function ChallengeDetailSheet(
  { challenge, onClose, onAccept, onViewRoute, isMembershipPending = false },
  ref
) {
  const sheetRef = useRef<BottomSheet>(null);
  const [runnersExpanded, setRunnersExpanded] = useState(false);
  const snapPoints = useMemo(() => ['60%', '85%'], []);

  useImperativeHandle(ref, () => ({
    open: () => sheetRef.current?.snapToIndex(0),
  }));

  const handleAccept = useCallback(() => {
    if (challenge) onAccept(challenge);
  }, [challenge, onAccept]);

  const handleViewRoute = useCallback(() => {
    if (challenge) onViewRoute(challenge);
  }, [challenge, onViewRoute]);

  const handleClose = useCallback(() => {
    setRunnersExpanded(false);
    onClose();
  }, [onClose]);

  if (!challenge) return null;

  const runners = challenge.topParticipants ?? [];
  const visibleRunners = runnersExpanded
    ? runners
    : runners.slice(0, VISIBLE_RUNNERS);
  const hiddenCount =
    (challenge.totalParticipants ?? 0) - visibleRunners.length;
  const [statusLabel, statusDetail] = getStatus(challenge);
  const goalCaption = getGoalCaption(challenge.timeGoal);
  const action = getMembershipAction(challenge);

  return (
    <BottomSheet
      ref={sheetRef}
      snapPoints={snapPoints}
      enablePanDownToClose
      onClose={handleClose}
      backgroundStyle={styles.sheet}
      handleStyle={styles.handleArea}
      handleIndicatorStyle={styles.handle}
    >
      <BottomSheetScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <Text style={styles.title} numberOfLines={2}>
            {challenge.title}
          </Text>
          <View style={styles.creatorRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarInitial}>
                {challenge.creatorHandle.charAt(1).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.creatorText}>
              {challenge.creatorHandle} created this
            </Text>
          </View>
          <View style={styles.statusPill}>
            <Text style={styles.statusLabel}>{statusLabel}</Text>
            {statusDetail && (
              <Text style={styles.statusDetail}>
                {'  •  '}
                {statusDetail}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.statsCard}>
          <View>
            <Text style={styles.distance}>
              {challenge.distance.toFixed(1)} Km
            </Text>
            {goalCaption && <Text style={styles.caption}>{goalCaption}</Text>}
          </View>
          <RouteSparkline
            coordinates={challenge.routeCoordinates}
            width={101.5}
            height={63}
            strokeWidth={2}
            color={palette.brand}
          />
        </View>

        <View>
          <Text style={styles.sectionTitle}>Top Runners</Text>
          {runners.length === 0 ? (
            <Text style={styles.caption}>
              No runs yet. Be the first to set a time.
            </Text>
          ) : (
            <View style={styles.runners}>
              {runners[0]?.isLeader && (
                <View style={styles.leaderPill}>
                  <Text style={styles.leaderLabel}>leader</Text>
                </View>
              )}
              {visibleRunners.map((participant, index) => (
                <RunnerRow
                  key={participant.id}
                  participant={participant}
                  rank={index + 1}
                />
              ))}
            </View>
          )}
          {!runnersExpanded && hiddenCount > 0 && runners.length > 0 && (
            <Pressable
              onPress={() => setRunnersExpanded(true)}
              style={styles.moreRow}
            >
              <Text style={styles.caption}>
                +{hiddenCount} more participant{hiddenCount !== 1 ? 's' : ''}
              </Text>
              <ChevronDown
                size={12}
                color={palette.chipText}
                strokeWidth={0.5}
                absoluteStrokeWidth
              />
            </Pressable>
          )}
        </View>

        <View style={styles.actions}>
          <Button
            title={action.title}
            variant={action.variant}
            disabled={action.disabled}
            loading={isMembershipPending}
            onPress={handleAccept}
          />
          <Button
            title='View Full Route'
            variant='outline'
            onPress={handleViewRoute}
          />
        </View>
      </BottomSheetScrollView>
    </BottomSheet>
  );
});

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: palette.white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.09,
    shadowRadius: 17,
    elevation: 12,
  },
  handleArea: {
    paddingTop: 18,
    paddingBottom: 0,
  },
  handle: {
    width: 61,
    height: 5,
    borderRadius: 13,
    backgroundColor: '#EEEEEE',
  },
  content: {
    paddingTop: 30,
    paddingLeft: 31,
    paddingRight: 46,
    paddingBottom: 32,
    gap: 19,
  },
  title: {
    fontFamily: 'DaysOne_400Regular',
    fontSize: 27,
    lineHeight: 30,
    color: '#000000',
  },
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  avatar: {
    width: 23,
    height: 23,
    borderRadius: 11.5,
    backgroundColor: palette.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 12,
    color: palette.white,
  },
  creatorText: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 10,
    color: palette.chipText,
  },
  statusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    height: 24,
    marginTop: 6,
    paddingHorizontal: 13,
    borderRadius: 22,
    borderWidth: 0.7,
    borderColor: palette.brand,
    backgroundColor: 'rgba(67,145,127,0.19)',
  },
  statusLabel: {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 7,
    color: palette.brand,
  },
  statusDetail: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 7,
    color: palette.brand,
  },
  statsCard: {
    height: 105,
    borderRadius: 13,
    backgroundColor: palette.cardTop,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 19,
    paddingRight: 23,
  },
  distance: {
    fontFamily: 'DaysOne_400Regular',
    fontSize: 24,
    lineHeight: 28,
    color: '#000000',
  },
  caption: {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 10,
    lineHeight: 12,
    color: palette.chipText,
  },
  sectionTitle: {
    fontFamily: 'DaysOne_400Regular',
    fontSize: 15,
    lineHeight: 22,
    color: '#000000',
    marginBottom: 5,
  },
  runners: {
    marginTop: 0,
  },
  leaderPill: {
    position: 'absolute',
    top: -8,
    right: 12,
    zIndex: 1,
    width: 36,
    height: 13,
    borderRadius: 22,
    backgroundColor: 'rgba(67,145,127,0.33)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaderLabel: {
    fontFamily: 'InstrumentSans_500Medium',
    fontSize: 6,
    lineHeight: 8,
    color: palette.brand,
  },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 13,
  },
  actions: {
    gap: 8,
  },
});
