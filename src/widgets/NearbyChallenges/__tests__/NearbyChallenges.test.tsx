/**
 * Integration test: real widget, shared challenges query, location hook and
 * distance sorting. Only Supabase, Clerk and the device location are mocked.
 */
import { useLocationStore } from '@screens/map/store/locationStore';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import React from 'react';

import * as challengesApi from '../../../services/supabase/challenges';
import type { ChallengeFeedRow } from '../../../services/supabase/challenges';
import NearbyChallenges from '../ui/NearbyChallenges';

jest.mock('@clerk/expo', () => ({
  useUser: () => ({ user: { id: 'user_test123' } }),
}));

jest.mock('../../../services/supabase/challenges', () => ({
  listChallengeFeed: jest.fn(),
  listChallengeLeaderboard: jest.fn(),
  joinChallenge: jest.fn(),
  leaveChallenge: jest.fn(),
}));

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('../../../theme/ThemeProvider', () => ({
  useTheme: () => ({
    colors: { textSecondary: '#666', primary: '#10B981', background: '#fff' },
  }),
}));

const api = jest.mocked(challengesApi);
const location = jest.mocked(Location);

// Samba (~5 km south of Marginal).
const USER_POSITION = { coords: { latitude: -8.86, longitude: 13.2 } };

function feedRow(
  id: string,
  title: string,
  start: [number, number],
  overrides: Partial<ChallengeFeedRow> = {}
): ChallengeFeedRow {
  return {
    id,
    creator_id: 'user_creator',
    creator_handle: 'devdario',
    title,
    description: null,
    is_public: true,
    distance_m: 5000,
    time_goal_sec: 1500,
    area_id: null,
    area_name: 'Luanda',
    route_geojson: { type: 'LineString', coordinates: [start, start] },
    starts_at: '2026-12-01T00:00:00Z',
    ends_at: '2099-01-31T23:59:59Z',
    is_featured: false,
    participant_count: 0,
    created_at: '2026-12-01T00:00:00Z',
    status: 'active',
    is_joined: false,
    ...overrides,
  };
}

function renderWidget() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <NearbyChallenges />
    </QueryClientProvider>
  );
}

describe('NearbyChallenges (integration)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useLocationStore.setState({
      lastKnownLatitude: null,
      lastKnownLongitude: null,
    });
    api.listChallengeFeed.mockResolvedValue([
      feedRow('far', 'Marginal Sunrise Sprint', [13.229, -8.8128]),
      feedRow('near', 'Samba Loop', [13.201, -8.859]),
      feedRow('done', 'Old Race', [13.2, -8.86], { status: 'completed' }),
    ]);
  });

  it('lists open challenges closest first when location is granted', async () => {
    location.getForegroundPermissionsAsync.mockResolvedValue({
      granted: true,
    } as Location.LocationPermissionResponse);
    location.getLastKnownPositionAsync.mockResolvedValue(
      USER_POSITION as Location.LocationObject
    );

    renderWidget();

    await waitFor(() => {
      const titles = screen
        .getAllByText(/Samba Loop|Marginal Sunrise Sprint/)
        .map((node) => node.props.children);
      expect(titles).toEqual(['Samba Loop', 'Marginal Sunrise Sprint']);
    });
    expect(screen.queryByText('Old Race')).toBeNull();
  });

  it('still lists challenges without prompting when location is denied', async () => {
    location.getForegroundPermissionsAsync.mockResolvedValue({
      granted: false,
    } as Location.LocationPermissionResponse);

    renderWidget();

    expect(await screen.findByText('Marginal Sunrise Sprint')).toBeTruthy();
    expect(screen.getByText('Samba Loop')).toBeTruthy();
    expect(location.getLastKnownPositionAsync).not.toHaveBeenCalled();
  });

  it('shows the empty state when there are no open challenges', async () => {
    location.getForegroundPermissionsAsync.mockResolvedValue({
      granted: false,
    } as Location.LocationPermissionResponse);
    api.listChallengeFeed.mockResolvedValue([]);

    renderWidget();

    expect(await screen.findByText('No challenges yet')).toBeTruthy();
  });
});
