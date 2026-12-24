import { ExpoConfig, ConfigContext } from 'expo/config';
import withAndroidPlayConsoleFixes from './plugins/withAndroidPlayConsoleFixes.js';
import withFixReanimatedWorklets from './plugins/withFixReanimatedWorklets.js';
import withMapLibreNetworking from './plugins/withMapLibreNetworking.js';

// Dynamic Expo config equivalent of app.json

// Public Worker URL only; database credentials never belong in the app.
// The default is the live Worker, so a local build never ships with community status switched off.
const COMMUNITY_API_URL = process.env.COMMUNITY_API_URL || 'https://berlin-public-community.iustin-nitza.workers.dev';
if (process.env.EAS_BUILD === 'true' && !COMMUNITY_API_URL.startsWith('https://')) {
  throw new Error('COMMUNITY_API_URL must be an HTTPS Worker URL in a store release');
}

const LOCATION_ONLY_WHILE_OPEN =
  'Berlin Public only uses your location while the app is open, to show where you are and how far away amenities are.';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Berlin Public',
  slug: 'berlin-public',
  version: '1.1.0',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  scheme: 'berlinpublic',
  description: 'Find public fountains, restrooms, and essential amenities across Berlin. Save favorites and browse cached amenity data offline.',
  primaryColor: '#3B82F6',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.blobstudio.berlinpublic',
    buildNumber: '11',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      // Lets "Navigate" find these apps before falling back to Apple Maps.
      LSApplicationQueriesSchemes: ['citymapper', 'comgooglemaps'],
      // The screens are not laid out for iPhone landscape. iPad keeps all orientations.
      UISupportedInterfaceOrientations: ['UIInterfaceOrientationPortrait'],
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      // Community reports: a random installation ID and the chosen status.
      NSPrivacyCollectedDataTypes: ['NSPrivacyCollectedDataTypeDeviceID', 'NSPrivacyCollectedDataTypeOtherUserContent'].map((type) => ({
        NSPrivacyCollectedDataType: type,
        NSPrivacyCollectedDataTypeLinked: true,
        NSPrivacyCollectedDataTypeTracking: false,
        NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
      })),
      // Same reasons as the manifests of the bundled libraries.
      NSPrivacyAccessedAPITypes: [
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp', NSPrivacyAccessedAPITypeReasons: ['C617.1', '0A2A.1', '3B52.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace', NSPrivacyAccessedAPITypeReasons: ['E174.1', '85F4.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] },
        { NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategorySystemBootTime', NSPrivacyAccessedAPITypeReasons: ['35F9.1'] },
      ],
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#3CA8E8',
    },
    package: 'com.blobstudio.berlinpublic',
    permissions: [
      'ACCESS_FINE_LOCATION',
      'ACCESS_COARSE_LOCATION'
    ],
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    [
      'expo-build-properties',
      {
        ios: {
          enableSceneSupport: true,
        },
      },
    ],
    withAndroidPlayConsoleFixes as any,
    withFixReanimatedWorklets as any,
    withMapLibreNetworking as any,
    'expo-asset',
    'expo-font',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#3CA8E8',
        image: './assets/splash-icon.png',
      },
    ],
    [
      'expo-location',
      {
        // This plugin owns the iOS usage strings; values in ios.infoPlist are overwritten.
        locationWhenInUsePermission:
          'Berlin Public uses your location to show where you are on the map and how far away amenities are. For example, it shows the walking time to the closest public toilet.',
        // The app never asks for these. expo-location links the APIs, so Apple's
        // upload check needs a string; the defaults wrongly suggest the app uses them.
        locationAlwaysAndWhenInUsePermission: LOCATION_ONLY_WHILE_OPEN,
        locationAlwaysPermission: LOCATION_ONLY_WHILE_OPEN,
        motionUsagePermission: 'Berlin Public does not use motion data.',
      },
    ],
    '@maplibre/maplibre-react-native',
  ],
  extra: {
    communityApiUrl: COMMUNITY_API_URL,
    eas: {
      projectId: '3b7bdd53-574d-4362-ae7c-6d9883b4dfca',
    },
  },
});
