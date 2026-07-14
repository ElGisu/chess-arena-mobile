class SoundMock {
  static setCategory() {}

  constructor(_asset, basePathOrCallback, callback) {
    const onLoad =
      typeof basePathOrCallback === 'function' ? basePathOrCallback : callback;

    if (onLoad) {
      onLoad(null, {
        duration: 0,
        numberOfChannels: 1,
      });
    }
  }

  isLoaded() {
    return true;
  }

  play() {
    return this;
  }

  stop(callback) {
    if (callback) {
      callback();
    }

    return this;
  }

  setCurrentTime() {
    return this;
  }

  release() {
    return this;
  }
}

module.exports = SoundMock;
