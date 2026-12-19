/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    '@creditcompass/api-client',
    '@creditcompass/contracts',
    '@creditcompass/design-tokens',
    '@creditcompass/domain',
  ],
};

export default nextConfig;
