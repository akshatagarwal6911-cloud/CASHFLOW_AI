const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);
const nativeWindConfig = withNativeWind(config, { input: './global.css' });

const prevResolveRequest = nativeWindConfig.resolver?.resolveRequest;

nativeWindConfig.resolver = {
  ...nativeWindConfig.resolver,
  resolveRequest(context, moduleName, platform) {
    if (
      platform !== 'web' &&
      context.originModulePath &&
      context.originModulePath.includes(`${path.sep}expo-crypto${path.sep}`)
    ) {
      if (moduleName === './ExpoCrypto') {
        return {
          filePath: path.resolve(__dirname, 'src/lib/safeExpoCrypto.ts'),
          type: 'sourceFile',
        };
      }
      if (moduleName === './ExpoCryptoAES') {
        return {
          filePath: path.resolve(__dirname, 'src/lib/safeExpoCryptoAes.ts'),
          type: 'sourceFile',
        };
      }
    }

    if (prevResolveRequest) {
      return prevResolveRequest(context, moduleName, platform);
    }
    return context.resolveRequest(context, moduleName, platform);
  },
};

module.exports = nativeWindConfig;
