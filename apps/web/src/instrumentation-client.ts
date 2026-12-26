import * as Sentry from '@sentry/nextjs';

// Browser-side Sentry initialization. The DSN is a public client key; override it per
// environment with NEXT_PUBLIC_SENTRY_DSN. PII, replay, and feedback stay off for this
// financial app.
Sentry.init({
  dsn:
    process.env.NEXT_PUBLIC_SENTRY_DSN ??
    'https://97279b0a42b9fc75f4955286eb479f5b@o4512655716188160.ingest.de.sentry.io/4512656579625040',
  environment: process.env.NODE_ENV ?? 'development',
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    stackFrameVariables: false,
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
