/** @type {import('next').NextConfig} */
const isProduction = process.env.NODE_ENV === 'production';

function configuredOrigin(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') return parsed.origin;
    if (!isProduction && parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname)) {
      return parsed.origin;
    }
  } catch {
    // Invalid optional public URL is omitted from CSP; application config validation remains separate.
  }
  return null;
}

const connectSources = [
  "'self'",
  configuredOrigin(process.env.NEXT_PUBLIC_API_BASE_URL),
  configuredOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL),
  ...(isProduction ? [] : ['http://127.0.0.1:4000', 'http://localhost:4000']),
].filter(Boolean);

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProduction ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'img-src \'self\' data: https:',
  "font-src 'self' https://fonts.gstatic.com data:",
  `connect-src ${connectSources.join(' ')}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProduction ? ['upgrade-insecure-requests'] : []),
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    '@creditcompass/api-client',
    '@creditcompass/contracts',
    '@creditcompass/design-tokens',
    '@creditcompass/domain',
  ],
  async headers() {
    const headers = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'geolocation=(), microphone=(), camera=()' },
      { key: 'Content-Security-Policy', value: contentSecurityPolicy },
    ];
    if (isProduction) {
      headers.push({
        key: 'Strict-Transport-Security',
        value: 'max-age=31536000; includeSubDomains',
      });
    }
    return [{ source: '/:path*', headers }];
  },
};

export default nextConfig;
