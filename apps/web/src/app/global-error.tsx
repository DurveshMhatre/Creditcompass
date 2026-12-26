'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import { reportWebError } from '../lib/report-error';

export default function GlobalErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
    reportWebError('global_boundary');
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          background:
            'radial-gradient(circle at 18% 12%, rgba(76,145,200,0.32), transparent 45%), radial-gradient(circle at 82% 88%, rgba(38,115,166,0.3), transparent 50%), #071524',
          color: '#E7F1F8',
          fontFamily: 'Inter, Arial, sans-serif',
        }}
      >
        <main style={{ minHeight: '100vh', display: 'grid', placeContent: 'center', padding: '24px', textAlign: 'center' }}>
          <div
            style={{
              maxWidth: '420px',
              borderRadius: '24px',
              border: '1px solid rgba(76,145,200,0.25)',
              background: 'rgba(16,42,67,0.55)',
              backdropFilter: 'blur(24px)',
              WebkitBackdropFilter: 'blur(24px)',
              padding: '32px 24px',
              boxShadow: '0 24px 60px -24px rgba(2,12,24,0.65), inset 0 1px 0 rgba(76,145,200,0.25)',
            }}
          >
            <h1 style={{ fontSize: '1.5rem', marginBottom: '8px', fontFamily: 'Plus Jakarta Sans, Inter, sans-serif' }}>
              CreditCompass is temporarily unavailable
            </h1>
            <p style={{ color: '#B6C8DF', marginBottom: '24px' }}>Your information is safe. Please try again.</p>
            <button
              type="button"
              onClick={reset}
              style={{
                justifySelf: 'center',
                border: 0,
                borderRadius: '9999px',
                padding: '12px 24px',
                background: '#7FC4F2',
                color: '#061826',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
