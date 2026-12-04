'use client';

import { Authenticated } from '@refinedev/core';
import { ThemedLayoutV2, ThemedSiderV2 } from '@refinedev/antd';
import type { ReactNode } from 'react';
import { AppHeader, AppTitle } from '@/components/AppHeader';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Authenticated key="app" redirectOnFail="/login">
      <ThemedLayoutV2
        Header={AppHeader}
        Title={AppTitle}
        Sider={(props) => <ThemedSiderV2 {...props} render={({ items }) => items} fixed />}
      >
        {children}
      </ThemedLayoutV2>
    </Authenticated>
  );
}
