import type { Metadata } from 'next';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import { Suspense, type ReactNode } from 'react';
import { RefineContext } from '@/providers/refine-context';
import './globals.css';

export const metadata: Metadata = {
  title: 'Mermok Admin',
  robots: { index: false, follow: false },
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de">
      <body>
        <AntdRegistry>
          <Suspense>
            <RefineContext>{children}</RefineContext>
          </Suspense>
        </AntdRegistry>
      </body>
    </html>
  );
}
