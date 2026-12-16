const http = require('node:http');
const { randomBytes, randomUUID, verify } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

// Ödüller tekrarlanır: her 3 kabul edilen davet davet edene INVITE_REWARD_DAYS, her 5 tamamlanan video izleyene AD_REWARD_DAYS ekler.
const INVITES_NEEDED = 3;
const ADS_NEEDED = 5;
const INVITE_REWARD_DAYS = 14;
const AD_REWARD_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;
const KEY_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';
const TICKET_WINDOW = 30 * 60 * 1000;
const CALLBACK_WINDOW = 3 * 24 * 60 * 60 * 1000;

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function readBody(request) {
  let length = 0;
  const parts = [];
  for await (const part of request) {
    length += part.length;
    if (length > 8192) fail(413, 'İstek çok uzun.');
    parts.push(part);
  }
  try {
    const body = JSON.parse(Buffer.concat(parts).toString('utf8'));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch {}
  fail(400, 'İstek okunamadı.');
}

function createPlusServer({ database, authUrl, authKey, adUnits=[], request=fetch }) {
  if (!authUrl?.startsWith('https://') || !authKey) throw new Error('Supabase HTTPS adresi ve yayınlanabilir anahtar gerekli.');
  const authBase = authUrl.replace(/\/$/, '') + '/auth/v1';
  const allowedUnits = new Set(adUnits.map(unit => unit.split('/').at(-1)));
  const db = new DatabaseSync(database);
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, invite_code TEXT UNIQUE NOT NULL);
    CREATE TABLE IF NOT EXISTS referrals (guest TEXT PRIMARY KEY REFERENCES members(id), inviter TEXT NOT NULL REFERENCES members(id), CHECK(guest<>inviter));
    CREATE INDEX IF NOT EXISTS referrals_by_inviter ON referrals(inviter);
    CREATE TABLE IF NOT EXISTS ad_tickets (id TEXT PRIMARY KEY, member TEXT NOT NULL REFERENCES members(id), issued_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS ad_rewards (transaction_id TEXT PRIMARY KEY, ticket TEXT UNIQUE NOT NULL, member TEXT NOT NULL REFERENCES members(id));
    CREATE INDEX IF NOT EXISTS ad_rewards_by_member ON ad_rewards(member);
  `);
  // Eski kurulumlarda Plus süresi kolonu yoksa eklenir (kalıcı Plus artık kullanılmıyor).
  if (!db.prepare('PRAGMA table_info(members)').all().some(column => column.name === 'plus_until')) {
    db.exec('ALTER TABLE members ADD COLUMN plus_until INTEGER NOT NULL DEFAULT 0');
  }

  const memberById = db.prepare('SELECT id,invite_code FROM members WHERE id=?');
  const register = db.prepare('INSERT OR IGNORE INTO members(id,invite_code) VALUES (?,?)');
  const accept = db.prepare('INSERT INTO referrals(guest,inviter) VALUES (?,?) ON CONFLICT(guest) DO NOTHING');
  const findInviter = db.prepare('SELECT id FROM members WHERE invite_code=?');
  const acceptedInvite = db.prepare('SELECT inviter FROM referrals WHERE guest=?');
  const countInvites = db.prepare('SELECT count(*) AS count FROM referrals WHERE inviter=?');
  const countAds = db.prepare('SELECT count(*) AS count FROM ad_rewards WHERE member=?');
  const saveTicket = db.prepare('INSERT INTO ad_tickets(id,member,issued_at) VALUES (?,?,?)');
  const findTicket = db.prepare('SELECT member,issued_at FROM ad_tickets WHERE id=?');
  const saveReward = db.prepare('INSERT INTO ad_rewards(transaction_id,ticket,member) VALUES (?,?,?) ON CONFLICT DO NOTHING');
  const pruneTickets = db.prepare('DELETE FROM ad_tickets WHERE issued_at<?');
  const getPlusUntil = db.prepare('SELECT plus_until FROM members WHERE id=?');
  const setPlusUntil = db.prepare('UPDATE members SET plus_until=? WHERE id=?');
  let keys,keysUntil=0,loadingKeys;

  async function auth(path, options={}) {
    const response = await request(authBase + path, {
      ...options,
      headers:{ apikey:authKey, 'Content-Type':'application/json', ...options.headers },
      signal:AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      if (response.status===429) fail(429,'Biraz bekleyip yeniden dene.');
      if (response.status>=500) fail(503,'Hesap hizmetine ulaşılamadı.');
      fail(path==='/user'||path.startsWith('/token')?401:400,'E-posta, kod veya oturum doğrulanamadı.');
    }
    return response.json();
  }

  function publicTokens(session) {
    return {accessToken:session.access_token,refreshToken:session.refresh_token};
  }

  async function requireMember(req) {
    const token=req.headers.authorization;
    if (typeof token!=='string'||!token.startsWith('Bearer ')) fail(401,'Plus hesabına giriş yap.');
    const user=await auth('/user',{headers:{Authorization:token}});
    if (!user.id||!user.email_confirmed_at) fail(403,'E-posta adresin doğrulanmalı.');
    let member=memberById.get(user.id);
    while (!member) {
      register.run(user.id,randomBytes(5).toString('hex').toUpperCase());
      member=memberById.get(user.id);
    }
    return member;
  }

  // Süre üst üste biner: aktif bir süre varsa bitişine, yoksa şimdiye eklenir.
  function grantPlus(memberId, days) {
    const now = Date.now();
    const current = getPlusUntil.get(memberId)?.plus_until || 0;
    setPlusUntil.run(Math.max(now, current) + days * DAY, memberId);
  }

  function memberStatus(member) {
    const now = Date.now();
    const invites = countInvites.get(member.id).count;
    const ads = countAds.get(member.id).count;
    const plusUntil = getPlusUntil.get(member.id)?.plus_until || 0;
    const active = plusUntil > now;
    return {
      inviteCode:member.invite_code,
      inviteAccepted:!!acceptedInvite.get(member.id),
      invites,ads,
      invitesNeeded:INVITES_NEEDED,adsNeeded:ADS_NEEDED,
      // Bir sonraki ödüle kalan ilerleme (0..target-1).
      invitesProgress:invites%INVITES_NEEDED,adsProgress:ads%ADS_NEEDED,
      inviteRewardDays:INVITE_REWARD_DAYS,adRewardDays:AD_REWARD_DAYS,
      plus:active,plusUntil:active?plusUntil:0,
    };
  }

  async function verificationKeys() {
    if (keys&&Date.now()<keysUntil) return keys;
    if (!loadingKeys) {
      loadingKeys=(async()=>{
        const response=await request(KEY_URL,{signal:AbortSignal.timeout(7000)});
        if (!response.ok) fail(503,'Reklam doğrulama anahtarlarına ulaşılamadı.');
        const data=await response.json();
        if (!Array.isArray(data.keys)) fail(503,'Reklam doğrulama anahtarları alınamadı.');
        keys=new Map(data.keys.map(key=>[String(key.keyId),key.pem]));
        keysUntil=Date.now()+6*60*60*1000;
        return keys;
      })().finally(()=>{loadingKeys=null;});
    }
    return loadingKeys;
  }

  async function verifyReward(rawQuery) {
    const signed=/^(.+)&signature=([A-Za-z0-9_%=-]+)&key_id=(\d+)$/.exec(rawQuery);
    if (!signed) fail(400,'Reklam doğrulaması eksik.');
    const [,content,signature,keyId]=signed;
    let key=(await verificationKeys()).get(keyId);
    if (!key) {
      keysUntil=0;
      key=(await verificationKeys()).get(keyId);
    }
    let decodedContent,signatureBytes;
    try{
      decodedContent=decodeURIComponent(content);
      signatureBytes=Buffer.from(decodeURIComponent(signature),'base64url');
    }catch{fail(400,'Reklam doğrulaması okunamadı.');}
    if (!key||(!verify('sha256',Buffer.from(content),key,signatureBytes)&&
      (decodedContent===content||!verify('sha256',Buffer.from(decodedContent),key,signatureBytes)))) {
      fail(403,'Reklam doğrulanamadı.');
    }
    const params=new URLSearchParams(content);
    const tx=params.get('transaction_id'),ticket=params.get('custom_data');
    const userId=params.get('user_id');
    const timestamp=Number(params.get('timestamp'));
    if (!allowedUnits.has(params.get('ad_unit'))) fail(400,'Reklam birimi geçersiz.');
    // The AdMob console can verify the callback without linking it to a reward session.
    if (!ticket&&!userId) return;
    const time=timestamp>=1e15?Math.floor(timestamp/1000):timestamp;
    const now=Date.now();
    if (!tx||tx.length>128||!ticket||!Number.isSafeInteger(timestamp)
      ||time<now-CALLBACK_WINDOW||time>now+60000) fail(400,'Ödül bilgisi geçersiz.');
    const issued=findTicket.get(ticket);
    if (!issued||issued.member!==userId||time<issued.issued_at-60000||
      time>issued.issued_at+TICKET_WINDOW) fail(400,'Ödül oturumu geçersiz.');
    const saved=saveReward.run(tx,ticket,issued.member);
    // Aynı işlem iki kez gelirse (ON CONFLICT) ödül yeniden verilmez.
    if (saved.changes===1&&countAds.get(issued.member).count%ADS_NEEDED===0) grantPlus(issued.member,AD_REWARD_DAYS);
  }

  async function route(req) {
    const url=new URL(req.url,'http://localhost');
    if (req.method==='GET'&&url.pathname==='/reward/ssv') {
      const queryStart=req.url.indexOf('?');
      await verifyReward(queryStart<0?'':req.url.slice(queryStart+1));
      return {ok:true};
    }
    if (req.method==='POST'&&url.pathname.startsWith('/auth/')) {
      const body=await readBody(req);
      if (url.pathname==='/auth/refresh') {
        if (typeof body.refreshToken!=='string'||body.refreshToken.length>4096) fail(400,'Oturum bilgisi geçersiz.');
        return publicTokens(await auth('/token?grant_type=refresh_token',{
          method:'POST',body:JSON.stringify({refresh_token:body.refreshToken}),
        }));
      }
      const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
      if (email.length>254||!/^\S+@\S+\.\S+$/.test(email)) fail(400,'Geçerli bir e-posta adresi gir.');
      if (url.pathname==='/auth/send') {
        await auth('/otp',{method:'POST',body:JSON.stringify({email,create_user:true})});
        return {ok:true};
      }
      if (url.pathname==='/auth/verify') {
        if (typeof body.code!=='string'||!/^\d{6,8}$/.test(body.code)) fail(400,'E-postadaki sayısal kodu yaz.');
        return publicTokens(await auth('/verify',{
          method:'POST',body:JSON.stringify({email,token:body.code,type:'email'}),
        }));
      }
      fail(404,'İşlem bulunamadı.');
    }
    const member=await requireMember(req);
    if (req.method==='GET'&&url.pathname==='/me') return memberStatus(member);
    if (req.method==='POST'&&url.pathname==='/invites/accept') {
      const body=await readBody(req);
      const code=typeof body.code==='string'?body.code.trim().toUpperCase():'';
      if (!/^[0-9A-F]{10}$/.test(code)) fail(400,'Davet kodunu kontrol et.');
      const inviter=findInviter.get(code);
      if (!inviter||inviter.id===member.id) fail(400,'Bir arkadaşının geçerli davet kodunu gir.');
      const accepted=accept.run(member.id,inviter.id);
      if (acceptedInvite.get(member.id)?.inviter!==inviter.id) fail(409,'Bu hesap başka bir daveti kullanmış.');
      if (accepted.changes===1&&countInvites.get(inviter.id).count%INVITES_NEEDED===0) grantPlus(inviter.id,INVITE_REWARD_DAYS);
      return memberStatus(member);
    }
    if (req.method==='POST'&&url.pathname==='/reward/ticket') {
      if (!allowedUnits.size) fail(503,'Ödüllü videolar henüz hazır değil.');
      const id=randomUUID(),now=Date.now();
      pruneTickets.run(now-CALLBACK_WINDOW-TICKET_WINDOW);
      saveTicket.run(id,member.id,now);
      return {ticket:id,userId:member.id};
    }
    fail(404,'İşlem bulunamadı.');
  }

  const server=http.createServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','no-store');
    try{
      res.end(JSON.stringify(await route(req)));
    }catch(error){
      res.statusCode=error.status||503;
      res.end(JSON.stringify({error:error.status?error.message:'Plus hizmetine ulaşılamadı.'}));
    }
  });
  server.on('close',()=>db.close());
  return server;
}

if (require.main===module) {
  const server=createPlusServer({
    database:process.env.DERSPDF_PLUS_DB||'derspdf-plus.sqlite',
    authUrl:process.env.SUPABASE_URL,
    authKey:process.env.SUPABASE_PUBLISHABLE_KEY,
    adUnits:(process.env.DERSPDF_REWARDED_AD_UNITS||'').split(',').map(unit=>unit.trim()).filter(Boolean),
  });
  const port=Number(process.env.PORT||3041);
  server.listen(port,()=>console.log(`DersPDF Plus servisi ${port} portunda çalışıyor.`));
}

module.exports={createPlusServer};
