const React = require('react');
const { FlatList } = require('react-native');

module.exports = {
  FlashList: props => React.createElement(FlatList, props),
  useMappingHelper: () => ({
    getMappingKey: key => String(key),
  }),
};
