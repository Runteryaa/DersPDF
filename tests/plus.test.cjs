const test = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync, sign } = require('node:crypto');
const { createPlusServer } = require('../server/plus.cjs');

const DAY = 24 * 60 * 60 * 1000;
const AD_UNIT = 'ca-app-pub-1/4444';
const KEY_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = publicKey.export({ type: 'spki', format: 'pem' });

// Supabase kullanıcı uçları ve AdMob anahtar uçları için sahte istemci.
function fakeRequest(url, options = {}) {
  if (url === KEY_URL) return json({ keys: [{ keyId: '1', pem }] });
  if (url.endsWith('/auth/v1/user')) {
    const id = String(options.headers.Authorization).replace('Bearer u-', '');
    return json({ id, email_confirmed_at: '2026-01-01T00:00:00Z' });
  }
  throw new Error('beklenmeyen istek ' + url);
}
const json = body => ({ ok: true, status: 200, json: async () => body });

async function start() {
  const server = createPlusServer({
    database: ':memory:', authUrl: 'https://example.supabase.co', authKey: 'pk',
    adUnits: ['ca-app-pub-1/' + AD_UNIT.split('/').at(-1)], request: fakeRequest,
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, user, body) => {
    const response = await fetch(base + path, {
      method,
      headers: { ...(user ? { Authorization: 'Bearer u-' + user } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, data: await response.json() };
  };
  return { server, call, close: () => new Promise(resolve => server.close(resolve)) };
}

// AdMob'un imzalı geri çağrısını taklit eder.
function signedCallback(ticket, userId, transaction) {
  const content = `ad_unit=4444&custom_data=${ticket}&timestamp=${Date.now()}&transaction_id=${transaction}&user_id=${userId}`;
  const signature = sign('sha256', Buffer.from(content), privateKey).toString('base64url');
  return `${content}&signature=${signature}&key_id=1`;
}

async function watchAd(env, userId, transaction) {
  const ticket = await env.call('POST', '/reward/ticket', userId, {});
  const query = signedCallback(ticket.data.ticket, ticket.data.userId, transaction);
  const response = await fetch(`${env.base}/reward/ssv?${query}`);
  return { status: response.status, query };
}

test('3 kabul edilen davet davet edene 14 gün Plus verir, süreler birikir', async () => {
  const env = await start();
  env.base = `http://127.0.0.1:${env.server.address().port}`;
  try {
    const host = (await env.call('GET', '/me', 'host')).data;
    assert.equal(host.plus, false);
    assert.equal(host.invitesProgress, 0);
    for (const guest of ['g1', 'g2']) {
      await env.call('GET', '/me', guest);
      await env.call('POST', '/invites/accept', guest, { code: host.inviteCode });
    }
    assert.equal((await env.call('GET', '/me', 'host')).data.plus, false, 'üçten önce Plus yok');
    assert.equal((await env.call('GET', '/me', 'host')).data.invitesProgress, 2);

    await env.call('GET', '/me', 'g3');
    await env.call('POST', '/invites/accept', 'g3', { code: host.inviteCode });
    const afterThree = (await env.call('GET', '/me', 'host')).data;
    assert.equal(afterThree.plus, true);
    assert.ok(Math.abs(afterThree.plusUntil - (Date.now() + 14 * DAY)) < 60000, '14 gün');
    assert.equal(afterThree.invitesProgress, 0);

    // Aynı davet tekrar kabul edilirse ödül çift verilmez.
    await env.call('POST', '/invites/accept', 'g3', { code: host.inviteCode });
    assert.equal((await env.call('GET', '/me', 'host')).data.plusUntil, afterThree.plusUntil);
  } finally {
    await env.close();
  }
});

test('5 tamamlanan video izleyene 7 gün Plus verir ve davetle birikir', async () => {
  const env = await start();
  env.base = `http://127.0.0.1:${env.server.address().port}`;
  try {
    const viewer = (await env.call('GET', '/me', 'viewer')).data;
    for (let i = 1; i <= 4; i++) assert.equal((await watchAd(env, 'viewer', 'tx' + i)).status, 200);
    assert.equal((await env.call('GET', '/me', 'viewer')).data.plus, false, 'dörtte Plus yok');
    const fifth = await watchAd(env, 'viewer', 'tx5');
    assert.equal(fifth.status, 200);
    const afterFive = (await env.call('GET', '/me', 'viewer')).data;
    assert.equal(afterFive.plus, true);
    assert.ok(Math.abs(afterFive.plusUntil - (Date.now() + 7 * DAY)) < 60000, '7 gün');
    assert.equal(afterFive.adsProgress, 0);

    // Aynı imzalı geri çağrı tekrar gelirse ödül sayılmaz.
    assert.equal((await fetch(`${env.base}/reward/ssv?${fifth.query}`)).status, 200);
    assert.equal((await env.call('GET', '/me', 'viewer')).data.ads, 5);

    // Üç davet, mevcut bitişe eklenir (yeni değil).
    for (const guest of ['x1', 'x2', 'x3']) {
      await env.call('GET', '/me', guest);
      await env.call('POST', '/invites/accept', guest, { code: viewer.inviteCode });
    }
    const stacked = (await env.call('GET', '/me', 'viewer')).data;
    assert.ok(Math.abs(stacked.plusUntil - (afterFive.plusUntil + 14 * DAY)) < 60000, 'süre üst üste bindi');
  } finally {
    await env.close();
  }
});
