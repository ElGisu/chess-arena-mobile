module.exports = {
  moduleNameMapper: {
    '^@shopify/flash-list$': '<rootDir>/__mocks__/flashList.js',
    '^react-native-sound$': '<rootDir>/__mocks__/reactNativeSound.js',
    '\\.wav$': '<rootDir>/__mocks__/fileMock.js',
  },
  preset: '@react-native/jest-preset',
};
