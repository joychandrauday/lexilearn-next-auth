// components/Providers.tsx
'use client'; // ⚠️ important

import { SessionProvider } from 'next-auth/react';
import { ReactNode } from 'react';
import { ConfigProvider } from 'antd';

// LegacySyncClient moved to DeferredIslands (idle-loaded): it is a
// fire-and-forget sync effect and must not block hydration.
export default function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider refetchOnWindowFocus={false}>
      <ConfigProvider
        theme={{
          token: {
            colorPrimary: '#0F766E',
            colorInfo: '#0F766E',
            colorLink: '#0F766E',
            colorSuccess: '#15803D',
            colorError: '#B91C1C',
            colorText: '#1A2E2A',
            colorTextSecondary: '#5B6B66',
            borderRadius: 10,
            fontFamily: 'var(--font-hind-siliguri), system-ui, sans-serif',
          },
        }}
      >
        {children}
      </ConfigProvider>
    </SessionProvider>
  );
}
