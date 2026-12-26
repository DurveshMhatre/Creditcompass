const path = require('path');
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getSentryExpoConfig(projectRoot);

config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

// pnpm hoists a second React copy (used by the web workspace) into node_modules/.pnpm/node_modules.
// Packages without a local react link (for example expo-router) can resolve that copy, causing
// "Invalid hook call" crashes on Android. Pin React imports to the mobile app's own React copy.
const mobileReactOrigin = path.join(projectRoot, 'package.json');
const previousResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'react' || moduleName.startsWith('react/')) {
    return context.resolveRequest(
      {
        ...context,
        originModulePath: mobileReactOrigin,
      },
      moduleName,
      platform
    );
  }

  if (previousResolveRequest) {
    return previousResolveRequest(context, moduleName, platform);
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
