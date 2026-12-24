'use client';

import { useEffect } from 'react';
import { reportWebError } from '../lib/report-error';
import { Icon, stitchBtnPrimary } from '@/components/StitchUI';

export default function RouteErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportWebError('route_boundary');
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-sm bg-background px-md py-xl text-center text-on-background">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-container text-on-danger-container">
        <Icon name="error" className="text-[24px]" />
      </div>
      <h1 className="font-headline text-headline-lg text-primary">We couldn’t load this page</h1>
      <p className="max-w-prose font-body text-body-md text-on-surface-variant">
        Your information is safe. Please try again.
      </p>
      <button type="button" onClick={reset} className={`${stitchBtnPrimary} mt-sm`}>
        <Icon name="refresh" className="text-[18px]" />
        Try again
      </button>
    </main>
  );
}
