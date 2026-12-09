'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { createSevenRcQueryClient } from '@17suit/module-seven-reservations-club/client';
import { useState, type PropsWithChildren } from 'react';

export function SevenRcClientProviders({ children }: PropsWithChildren) {
  const [queryClient] = useState(() => createSevenRcQueryClient());

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
