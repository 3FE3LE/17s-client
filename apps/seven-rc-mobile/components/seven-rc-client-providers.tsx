import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { createSevenRcQueryClient } from '@17suit/module-seven-reservations-club/client';
import { useState, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';
import { isClientError } from '../lib/error-messages';

// React Native has no window focus: treat the app coming to the foreground as
// focus, so queries that opt into `refetchOnWindowFocus` refresh on return.
// Registered once at module load; React Query owns the subscription lifecycle.
if (Platform.OS !== 'web') {
  focusManager.setEventListener((handleFocus) => {
    const subscription = AppState.addEventListener('change', (state) => {
      handleFocus(state === 'active');
    });
    return () => subscription.remove();
  });
}

function createQueryClient() {
  const client = createSevenRcQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({
    ...defaults,
    queries: {
      ...defaults.queries,
      // The shared client only recognizes `ApiError`, so it retried 7RC 401s once.
      retry: (failureCount, error) => !isClientError(error) && failureCount < 1,
    },
  });
  return client;
}

export function SevenRcClientProviders({ children }: PropsWithChildren) {
  const [queryClient] = useState(createQueryClient);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
