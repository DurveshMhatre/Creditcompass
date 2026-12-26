export const dynamic = 'force-dynamic';

// Temporary verification route: confirms a real server error reaches Sentry.
export async function GET() {
  throw new Error(`Sentry test error creditcompass-web server ${Date.now()}`);
}
