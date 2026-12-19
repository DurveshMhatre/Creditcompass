import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { colors, typography } from '@creditcompass/design-tokens';

export const metadata: Metadata = {
  title: 'CreditCompass',
  description: 'Understand your credit. Navigate towards better credit health.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN">
      <body
        style={{
          margin: 0,
          backgroundColor: colors.surface.light,
          color: colors.text.primary,
          fontFamily: typography.fontFamily.sans,
        }}
      >
        {children}
      </body>
    </html>
  );
}
