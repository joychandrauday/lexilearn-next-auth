// components/Providers.tsx
'use client'; // ⚠️ important

import { SessionProvider } from 'next-auth/react';
import { ReactNode } from 'react';
import QueryProvider from '../providers/QueryProvider';

// LegacySyncClient moved to DeferredIslands (idle-loaded): it is a
// fire-and-forget sync effect and must not block hydration.
export default function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <QueryProvider>
        {children}
      </QueryProvider>
    </SessionProvider>
  );
}
