import { supabase } from './client';
import type { Tables } from './database.types';

export type ChallengeFeedRow = Tables<'challenge_feed'>;
export type ChallengeLeaderboardRow = Tables<'challenge_leaderboard'>;

const LEADERBOARD_LIMIT = 10;

/** Every challenge the caller can see (public, or created by them), featured first. */
export async function listChallengeFeed(): Promise<ChallengeFeedRow[]> {
  const { data, error } = await supabase
    .from('challenge_feed')
    .select('*')
    .order('is_featured', { ascending: false })
    .order('starts_at', { ascending: false });

  if (error) throw error;
  return data;
}

/** Best placements of a challenge, fastest first. */
export async function listChallengeLeaderboard(
  challengeId: string
): Promise<ChallengeLeaderboardRow[]> {
  const { data, error } = await supabase
    .from('challenge_leaderboard')
    .select('*')
    .eq('challenge_id', challengeId)
    .order('placement', { ascending: true })
    .limit(LEADERBOARD_LIMIT);

  if (error) throw error;
  return data;
}

/** RLS only allows joining public challenges that are currently active. */
export async function joinChallenge(
  challengeId: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from('challenge_participants')
    .insert({ challenge_id: challengeId, user_id: userId });

  if (error) throw error;
}

export async function leaveChallenge(
  challengeId: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from('challenge_participants')
    .delete()
    .eq('challenge_id', challengeId)
    .eq('user_id', userId);

  if (error) throw error;
}
