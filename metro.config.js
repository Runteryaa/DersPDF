const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');
const { homedir } = require('node:os');
const localShare = require('./server/local-share.cjs');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('reader');
require('./mobile/prepare-reader.cjs')();

const previous = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => localShare(
  previous ? previous(middleware, server) : middleware,
  path.join(homedir(), '.derspdf', 'shares'),
);

module.exports = config;
