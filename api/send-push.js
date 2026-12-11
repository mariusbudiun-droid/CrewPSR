// Vercel Serverless Function — api/send-push.js
// Called every minute by Supabase pg_cron (via pg_net) with header x-cron-secret.
// Claims the due reminders from Supabase and sends them as Web Push.
//
// No env vars needed: VAPID keys and the cron secret live in Supabase Vault.
// The secret sent by pg_cron is passed back to Supabase, which checks it
// before returning anything (see supabase/push.sql: push_claim_due).
//
// Web Push encryption (RFC 8291, aes128gcm) and VAPID (RFC 8292) are
// implemented with Node's crypto module, so there are no npm dependencies.

import crypto from 'node:crypto';

const SUPA_URL = 'https://wudxxjidvajrfutgvnoa.supabase.co';
const SUPA_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind1ZHh4amlkdmFqcmZ1dGd2bm9hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5MzkwNjQsImV4cCI6MjA5MjUxNTA2NH0.HwbS7g4cjK3IV_J7bvsTLKExfnCd_qGOd_m-AcB4PMo';

const b64u = buf => Buffer.from(buf).toString('base64url');
const unb64u = s => Buffer.from(s, 'base64url');

async function rpc(fn, args) {
  const res = await fetch(`${SUPA_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: SUPA_ANON, Authorization: `Bearer ${SUPA_ANON}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${fn} ${res.status}: ${await res.text()}`);
  return res.json();
}

// ── VAPID JWT (ES256) ────────────────────────────────────────
function vapidAuth(endpoint, vapid) {
  const pub = unb64u(vapid.public); // 65 bytes, uncompressed point
  const key = crypto.createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC', crv: 'P-256',
      d: vapid.private,
      x: b64u(pub.subarray(1, 33)),
      y: b64u(pub.subarray(33, 65)),
    },
  });
  const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64u(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: vapid.subject || 'https://crew-psr-wyvq.vercel.app',
  }));
  const sig = crypto.sign('sha256', Buffer.from(`${header}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${vapid.public}`;
}

// ── Payload encryption (aes128gcm) ───────────────────────────
function hkdf(salt, ikm, info, len) {
  return Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len));
}

export function encryptPayload(p256dhB64, authB64, plaintext) {
  const uaPublic = unb64u(p256dhB64);
  const authSecret = unb64u(authB64);
  const ecdh = crypto.createECDH('prime256v1');
  const asPublic = ecdh.generateKeys();
  const shared = ecdh.computeSecret(uaPublic);
  const salt = crypto.randomBytes(16);

  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic]);
  const ikm = hkdf(authSecret, shared, keyInfo, 32);
  const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);

  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(plaintext), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);

  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

async function sendOne(item, vapid) {
  const payload = JSON.stringify({ title: item.title, body: item.body, tag: item.tag, url: '/' });
  const res = await fetch(item.endpoint, {
    method: 'POST',
    headers: {
      Authorization: vapidAuth(item.endpoint, vapid),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '900',
      Urgency: 'high',
      ...(item.tag ? { Topic: item.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) } : {}),
    },
    body: encryptPayload(item.p256dh, item.auth, payload),
  });
  if (res.ok) return { id: item.id, error: null, gone: false };
  const text = (await res.text().catch(() => '')).slice(0, 200);
  return { id: item.id, error: `${res.status} ${text}`, gone: res.status === 404 || res.status === 410 };
}

export default async function handler(req, res) {
  const secret = req.headers['x-cron-secret'];
  if (!secret) return res.status(403).json({ error: 'forbidden' });

  try {
    const claim = await rpc('push_claim_due', { p_secret: secret });
    const items = claim?.items || [];
    if (!items.length) return res.status(200).json({ sent: 0 });

    const results = await Promise.all(items.map(it =>
      sendOne(it, claim.vapid).catch(e => ({ id: it.id, error: String(e.message).slice(0, 200), gone: false }))
    ));
    const failed = results.filter(r => r.error);
    if (failed.length) await rpc('push_report', { p_secret: secret, p_results: failed });

    return res.status(200).json({ sent: results.length - failed.length, failed: failed.length });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
