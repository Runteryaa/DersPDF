const { getDefaultConfig } = require('expo/metro-config');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { homedir } = require('node:os');
const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('reader');
require('./mobile/prepare-reader.cjs')();

// The Expo development host relays books between devices on the same LAN.
const previous = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const next = previous ? previous(middleware,server) : middleware;
  return async (req,res,...args) => {
    const route = (req.url || '').split('?')[0];
    if (!route.startsWith('/derspdf/books')) return next(req,res,...args);
    const dir = path.join(homedir(),'.derspdf','shares');
    res.setHeader('Cache-Control','no-store');
    try {
      if (req.method === 'POST' && route === '/derspdf/books' && req.headers['content-type'] === 'application/pdf') {
        const chunks = []; let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 64*1024*1024) return res.writeHead(413).end();
          chunks.push(chunk);
        }
        const bytes = Buffer.concat(chunks);
        if (!bytes.subarray(0,1024).includes('%PDF-')) return res.writeHead(400).end();
        const id = randomUUID();
        await fs.promises.mkdir(dir,{recursive:true});
        await fs.promises.writeFile(path.join(dir,id),bytes,{flag:'wx'});
        return res.writeHead(201,{'Content-Type':'application/json'}).end(JSON.stringify({id}));
      }
      const match = /^\/derspdf\/books\/([a-f0-9-]{36})$/.exec(route);
      if (req.method === 'GET' && match) {
        const data = await fs.promises.readFile(path.join(dir,match[1]));
        return res.writeHead(200,{'Content-Type':'application/pdf'}).end(data);
      }
      res.writeHead(404).end();
    } catch (error) { res.writeHead(error.code === 'ENOENT' ? 404 : 500).end(); }
  };
};
module.exports = config;
