'use client';

import { SessionProvider } from 'next-auth/react';
import { ReactNode } from 'react';

// Keep root Providers minimal: antd ConfigProvider is excluded from the global
// guest bundle so pages without antd pay zero CSS-in-JS / runtime JS overhead.
export default function Providers({ children }: { children: ReactNode }) {
  return <SessionProvider refetchOnWindowFocus={false}>{children}</SessionProvider>;
}
