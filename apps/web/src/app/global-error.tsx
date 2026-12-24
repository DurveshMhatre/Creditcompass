'use client';

import { useEffect } from 'react';
import { reportWebError } from '../lib/report-error';

export default function GlobalErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportWebError('global_boundary');
  }, []);

  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#F6F8FB', color: '#142B4A', fontFamily: 'Arial, sans-serif' }}>
        <main style={{ minHeight: '100vh', display: 'grid', placeContent: 'center', padding: '24px', textAlign: 'center' }}>
          <h1 style={{ fontSize: '1.6rem', marginBottom: '8px' }}>CreditCompass is temporarily unavailable</h1>
          <p style={{ color: '#526174', marginBottom: '24px' }}>Your information is safe. Please try again.</p>
          <button
            type="button"
            onClick={reset}
            style={{ justifySelf: 'center', border: 0, borderRadius: '8px', padding: '12px 20px', background: '#142B4A', color: '#FFFFFF', fontWeight: 600, cursor: 'pointer' }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
