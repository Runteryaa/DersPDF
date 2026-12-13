import { build, defineConfig, preview } from 'vite';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir, networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { createSocket } from 'node:dgram';

const directory = join(homedir(), '.derspdf', 'shares');
const maxBytes = 64 * 1024 * 1024;

function privateAddress(ip) {
  return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}
let localReceiver;
async function startReceiver() {
  const adapters = Object.values(networkInterfaces()).flat();
  const candidates = adapters.filter(a => a?.family === 'IPv4' && !a.internal && privateAddress(a.address));
  const socket = createSocket('udp4');
  const preferred = await new Promise(resolve => {
    socket.once('error', () => resolve(null));
    socket.connect(9,'192.0.2.1', () => resolve(socket.address().address));
  });
  socket.close();
  const adapter = candidates.find(a => a.address === preferred) || candidates[0];
  if (!adapter) throw Error('Yerel ağ bulunamadı.');
  await build({configFile:false,logLevel:'error'});
  const receiver = await preview({
    configFile:false,logLevel:'error',preview:{host:adapter.address,port:5174},
    plugins:[{name:'local-transfer',configurePreviewServer:install}]
  });
  return receiver;
}

function install(server) {
  server.httpServer.once('close', () => {
    if (localReceiver) localReceiver.then(other => {
      if (other !== server) other.httpServer.close();
    }).catch(() => {});
    localReceiver = undefined;
  });
  server.middlewares.use(async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/local-receiver' && req.method === 'POST') {
      if (req.headers['x-derspdf'] !== 'qr') { res.writeHead(400).end(); return; }
      try {
        let address = server.httpServer.address();
        if (!privateAddress(address.address)) {
          localReceiver ??= startReceiver().catch(error => { localReceiver = undefined; throw error; });
          address = (await localReceiver).httpServer.address();
        }
        res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
          .end(JSON.stringify({origin:'http://'+address.address+':'+address.port}));
      } catch { res.writeHead(503).end(); }
      return;
    }
    if (!url.pathname.startsWith('/api/shares')) return next();
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      if (req.method === 'POST' && url.pathname === '/api/shares') {
        if (req.headers['content-type'] !== 'application/pdf') {
          res.writeHead(415).end(); return;
        }
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > maxBytes) { res.writeHead(413).end(); return; }
          chunks.push(chunk);
        }
        const bytes = Buffer.concat(chunks);
        if (!bytes.subarray(0,1024).includes('%PDF-')) { res.writeHead(400).end(); return; }
        await mkdir(directory, {recursive:true});
        const id = randomUUID();
        await writeFile(join(directory,id),bytes,{flag:'wx'});
        res.writeHead(201,{'Content-Type':'application/json'}).end(JSON.stringify({id}));
        return;
      }
      const match = /^\/api\/shares\/([0-9a-f-]{36})$/.exec(url.pathname);
      if (req.method === 'GET' && match) {
        const bytes = await readFile(join(directory,match[1]));
        res.writeHead(200,{'Content-Type':'application/octet-stream'}).end(bytes);
        return;
      }
      res.writeHead(404).end();
    } catch (error) { res.writeHead(error.code === 'ENOENT' ? 404 : 500).end(); }
  });
}
export default defineConfig({
  plugins:[{name:'derspdf-sharing',configureServer:install,configurePreviewServer:install}]
});
