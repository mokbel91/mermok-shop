'use client';

import { Authenticated } from '@refinedev/core';
import { ThemedLayoutV2, ThemedSiderV2 } from '@refinedev/antd';
import { useGetIdentity } from '@refinedev/core';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import type { StaffIdentity } from '@/providers/auth-provider';
import { AppHeader, AppTitle } from '@/components/AppHeader';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Authenticated key="app" redirectOnFail="/login">
      <ThemedLayoutV2
        Header={AppHeader}
        Title={AppTitle}
        Sider={(props) => <ThemedSiderV2 {...props} render={({ items }) => items} fixed />}
      >
        <Require2fa>{children}</Require2fa>
      </ThemedLayoutV2>
    </Authenticated>
  );
}

/** ADMIN without two-factor sign-in: every page except "Security" sends them there (the API blocks the rest anyway). */
function Require2fa({ children }: { children: ReactNode }) {
  const { data: me } = useGetIdentity<StaffIdentity>();
  const pathname = usePathname();
  const router = useRouter();
  const locked = !!me?.twoFactorRequired && !me.twoFactor && pathname !== '/security';
  useEffect(() => {
    if (locked) router.replace('/security');
  }, [locked, router]);
  return locked ? null : <>{children}</>;
}
