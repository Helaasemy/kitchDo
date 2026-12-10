module.exports = () => {
  const app = require('./app.json').expo;
  const plugins = [...(app.plugins ?? [])];
  plugins.push([
    'expo-build-properties',
    {
      android: {
        minSdkVersion: 26,
        kotlinVersion: '2.2.21',
      },
    },
  ]);
  return {
    ...app,
    plugins,
    extra: {
      ...(app.extra ?? {}),
      revenueCatIosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
      revenueCatAppleKey: process.env.EXPO_PUBLIC_REVENUECAT_APPLE_KEY ?? '',
      revenueCatTestStoreKey: process.env.EXPO_PUBLIC_REVENUECAT_TEST_STORE_KEY ?? '',
    },
  };
};
