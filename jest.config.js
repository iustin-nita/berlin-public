module.exports = {
  preset: 'jest-expo',
  // The first test of a file also loads React Native, which takes over 5 s on a cold CI runner.
  testTimeout: 20000,
  testPathIgnorePatterns: ['/node_modules/', '/.android.generated/', '/.ios.generated/', '/backend/'],
};
