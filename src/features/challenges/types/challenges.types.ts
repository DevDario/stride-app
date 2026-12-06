export type ChallengeFilter =
  | 'all'
  | 'nearby'
  | 'endingSoon'
  | 'mostPopular'
  | 'myCreated';

export interface ChallengeParticipant {
  id: string;
  handle: string;
  avatarUrl?: string;
  time?: string;
  isLeader?: boolean;
}

export interface Challenge {
  id: string;
  title: string;
  creatorId: string;
  creatorHandle: string;
  description?: string;
  /** Kilometres. */
  distance: number;
  /** `hh:mm:ss`, or null when the challenge has no time goal. */
  timeGoal: string | null;
  participantCount: number;
  location?: string;
  isFeatured: boolean;
  /** GeoJSON order: `[lng, lat]`. */
  routeCoordinates: [number, number][];
  startsAt: string;
  endsAt?: string;
  status: 'active' | 'upcoming' | 'completed';
  /** Kilometres; null until the user's location is known. */
  distanceFromUser: number | null;
  /** Whether the signed-in user has joined. */
  isJoined: boolean;
  topParticipants?: ChallengeParticipant[];
  totalParticipants?: number;
}
