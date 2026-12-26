import path from 'node:path';
import dotenv from 'dotenv';
import * as Sentry from '@sentry/nestjs';

// Load apps/api/.env before reading Sentry configuration (same precedence as main.ts).
dotenv.config({ path: path.resolve(import.meta.dirname, '..', '.env'), override: false });

const isProduction = process.env.NODE_ENV === 'production';

// Must initialize before any other application modules are imported (see main.ts).
// PII, headers, cookies, and request/response bodies are disabled for this financial API.
Sentry.init({
  dsn:
    process.env.SENTRY_DSN ??
    'https://a2250ce6492fd08d0822922eff748aaf@o4512655716188160.ingest.de.sentry.io/4512656580411472',
  environment: process.env.NODE_ENV ?? 'development',
  tracesSampleRate: isProduction ? 0.1 : 1.0,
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
