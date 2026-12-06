/**
 * Integration test: real screen, view model, hooks, mappers and React Query.
 * Only the network boundary (the Supabase challenges module) and Clerk are mocked.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import React from 'react';

import * as challengesApi from '../../../services/supabase/challenges';
import type { ChallengeFeedRow } from '../../../services/supabase/challenges';
import { ChallengesScreen } from '../screens/ChallengesScreen';

const USER_ID = 'user_test123';

jest.mock('@clerk/expo', () => ({
  useUser: () => ({ user: { id: 'user_test123' } }),
}));

jest.mock('../../../services/supabase/challenges', () => ({
  listChallengeFeed: jest.fn(),
  listChallengeLeaderboard: jest.fn(),
  joinChallenge: jest.fn(),
  leaveChallenge: jest.fn(),
}));

jest.mock('../../../theme/ThemeProvider', () => ({
  useTheme: () => ({
    colors: {
      background: '#fff',
      text: '#000',
      textSecondary: '#666',
      surface: '#eee',
      border: '#ddd',
      primary: '#10B981',
      secondary: '#555',
    },
    spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
    radii: { sm: 4, md: 8, lg: 16, full: 9999 },
    typography: { sizes: { lg: 18, sm: 14 }, weights: { bold: '700' } },
  }),
}));

jest.mock('@gorhom/bottom-sheet', () => {
  const Passthrough = ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  );
  return {
    __esModule: true,
    default: Passthrough,
    BottomSheetView: Passthrough,
    BottomSheetScrollView: Passthrough,
  };
});

const api = jest.mocked(challengesApi);

function feedRow(overrides: Partial<ChallengeFeedRow>): ChallengeFeedRow {
  return {
    id: 'c1',
    creator_id: 'user_creator',
    creator_handle: 'devdario',
    title: 'Marginal Sunrise Sprint',
    description: null,
    is_public: true,
    distance_m: 5000,
    time_goal_sec: 1500,
    area_id: 'a1',
    area_name: 'Ingombota',
    route_geojson: {
      type: 'LineString',
      coordinates: [
        [13.229, -8.8128],
        [13.2392, -8.8031],
      ],
    },
    starts_at: '2026-12-01T00:00:00Z',
    ends_at: '2099-01-31T23:59:59Z',
    is_featured: true,
    participant_count: 0,
    created_at: '2026-12-01T00:00:00Z',
    status: 'active',
    is_joined: false,
    ...overrides,
  };
}

function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ChallengesScreen />
    </QueryClientProvider>
  );
}

describe('ChallengesScreen (integration)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    api.listChallengeLeaderboard.mockResolvedValue([]);
  });

  it('renders challenges loaded from Supabase', async () => {
    api.listChallengeFeed.mockResolvedValue([
      feedRow({}),
      feedRow({
        id: 'c2',
        title: 'Samba Loop',
        is_featured: false,
        distance_m: 10000,
        time_goal_sec: 3300,
      }),
    ]);

    renderScreen();

    expect(await screen.findByText('Marginal Sunrise Sprint')).toBeTruthy();
    expect(screen.getByText('Samba Loop')).toBeTruthy();
    expect(screen.getByText(/10 km - 00:55:00/)).toBeTruthy();
  });

  it('joins a challenge and then offers to leave it', async () => {
    api.listChallengeFeed.mockResolvedValueOnce([feedRow({})]);
    api.listChallengeFeed.mockResolvedValue([
      feedRow({ is_joined: true, participant_count: 1 }),
    ]);
    api.joinChallenge.mockResolvedValue();

    renderScreen();

    fireEvent.press(await screen.findByText('Accept Challenge'));

    await waitFor(() =>
      expect(api.joinChallenge).toHaveBeenCalledWith('c1', USER_ID)
    );
    expect(await screen.findByText('Leave Challenge')).toBeTruthy();
  });

  it('does not allow joining an upcoming challenge', async () => {
    api.listChallengeFeed.mockResolvedValue([
      feedRow({ status: 'upcoming', starts_at: '2099-01-01T00:00:00Z' }),
    ]);

    renderScreen();

    fireEvent.press(await screen.findByText('Not Open Yet'));

    expect(api.joinChallenge).not.toHaveBeenCalled();
  });

  it('shows an error state with retry when loading fails', async () => {
    api.listChallengeFeed.mockRejectedValueOnce(new Error('network'));
    api.listChallengeFeed.mockResolvedValue([feedRow({})]);

    renderScreen();

    fireEvent.press(await screen.findByText('Try Again'));

    expect(await screen.findByText('Marginal Sunrise Sprint')).toBeTruthy();
  });

  it('filters to challenges created by the signed-in user', async () => {
    api.listChallengeFeed.mockResolvedValue([
      feedRow({ is_featured: false }),
      feedRow({
        id: 'c2',
        title: 'My Own Loop',
        is_featured: false,
        creator_id: USER_ID,
      }),
    ]);

    renderScreen();

    fireEvent.press(await screen.findByText('My Created'));

    expect(await screen.findByText('My Own Loop')).toBeTruthy();
    expect(screen.queryByText('Marginal Sunrise Sprint')).toBeNull();
  });

  it('shows the empty state when there are no challenges', async () => {
    api.listChallengeFeed.mockResolvedValue([]);

    renderScreen();

    expect(await screen.findByText('No challenges found')).toBeTruthy();
  });
});
