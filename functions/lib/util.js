/* shared helpers for the DAWWER API (Cloudflare Pages Functions) */

export const JSON_HEADERS = {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'};

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {status, headers: {...JSON_HEADERS, 'cache-control': 'no-store', ...extra}});
}
export function fail(message, status = 400, extra = {}) {
  return json({error: message}, status, extra);
}

export const nowISO = () => new Date().toISOString();
export const uid = (p) => p + '_' + crypto.randomUUID().replace(/-/g, '').slice(0, 22);

export function randomToken(bytes = 32) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map(b => b.toString(16).padStart(2, '0')).join('');
}

const enc = new TextEncoder();
export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

/* PBKDF2-SHA256 — iteration count is tuned to stay inside the Workers free-plan
   CPU budget (10ms); raise it on a paid plan. Stored as pbkdf2$iters$salt$hash */
export async function hashPassword(password, saltHex) {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', salt, iterations: 10000, hash: 'SHA-256'}, key, 256);
  return `pbkdf2$10000$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}
export async function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 4) return false;
  const [, , saltHex] = parts;
  const candidate = await hashPassword(password, saltHex);
  return timingSafeEqual(candidate, stored);
}
function bytesToHex(bytes) { return [...bytes].map(b => b.toString(16).padStart(2, '0')).join(''); }
function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}
export async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(String(secret)), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(String(text)));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqual(a, b) {
  const A = enc.encode(String(a)), B = enc.encode(String(b));
  if (A.length !== B.length) return false;
  let diff = 0;
  for (let i = 0; i < A.length; i++) diff |= A[i] ^ B[i];
  return diff === 0;
}

/* ---------- arabic-aware normalisation + answer hashing ---------- */
export function normalise(text) {
  return String(text || '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
export async function hashAnswer(answer, salt) {
  return sha256Hex(salt + '|' + normalise(answer));
}
export async function verifyAnswer(answer, salt, expectedHash) {
  const got = await hashAnswer(answer, salt);
  return timingSafeEqual(got, expectedHash);
}

/* ---------- request helpers ---------- */
export async function readJSON(request, maxBytes = 900000) {
  const type = request.headers.get('content-type') || '';
  if (!type.includes('application/json')) return {error: 'expected JSON'};
  const text = await request.text();
  if (text.length > maxBytes) return {error: 'payload too large'};
  try { return {data: JSON.parse(text)}; } catch (e) { return {error: 'invalid JSON'}; }
}

export function str(value, {min = 0, max = 200, trim = true} = {}) {
  if (typeof value !== 'string') return null;
  const out = trim ? value.trim() : value;
  if (out.length < min || out.length > max) return null;
  return out;
}
export function oneOf(value, allowed) {
  return allowed.includes(value) ? value : null;
}
export function num(value, {min = -Infinity, max = Infinity} = {}) {
  const n = typeof value === 'number' ? value : parseFloat(value);
  if (!isFinite(n) || n < min || n > max) return null;
  return n;
}

export function clientIP(request) {
  return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'unknown';
}

/* fixed-window rate limit kept in D1 */
export async function rateLimit(env, key, limit, windowSec) {
  const now = Math.floor(Date.now() / 1000);
  const bucket = now - (now % windowSec);
  try {
    const row = await env.DB.prepare('SELECT window_start, count FROM rate_limits WHERE key = ?').bind(key).first();
    if (!row || row.window_start !== bucket) {
      await env.DB.prepare('INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET window_start = ?, count = 1')
        .bind(key, bucket, bucket).run();
      return {ok: true, remaining: limit - 1};
    }
    if (row.count >= limit) return {ok: false, retryAfter: windowSec - (now - bucket)};
    await env.DB.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').bind(key).run();
    return {ok: true, remaining: limit - row.count - 1};
  } catch (e) {
    return {ok: true, remaining: 0};
  }
}

/* ---------- sessions ---------- */
export const SESSION_COOKIE = 'dw_session';
export const SESSION_DAYS = 30;

export function readCookie(request, name) {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}
export function sessionCookie(token, maxAge = SESSION_DAYS * 86400) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
export function clearCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export async function createSession(env, userId, request) {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const created = new Date();
  const expires = new Date(created.getTime() + SESSION_DAYS * 86400000);
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(tokenHash, userId, created.toISOString(), expires.toISOString(), clientIP(request), (request.headers.get('user-agent') || '').slice(0, 200))
    .run();
  return token;
}

export async function currentUser(env, request) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(`SELECT u.id, u.handle, u.display_name, u.role, u.area, u.notify, u.rating_sum, u.rating_count, u.created_at, u.gov, u.city, u.village, u.email, u.google_sub, u.disabled, u.avatar_at, s.expires_at
      FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`).bind(tokenHash).first();
  if (!row) return null;
  if (row.disabled) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  return row;
}

export function publicUser(row) {
  if (!row) return null;
  const avg = row.rating_count ? Math.round((row.rating_sum / row.rating_count) * 10) / 10 : null;
  return {
    id: row.id, handle: row.handle, display_name: row.display_name, role: row.role,
    area: row.area || null, gov: row.gov || null, city: row.city || null, village: row.village || null, email: row.email || null,
    avatar: row.avatar_at ? '/api/avatars/' + encodeURIComponent(row.id) + '?v=' + encodeURIComponent(row.avatar_at) : null,
    rating: avg, rating_count: row.rating_count || 0, created_at: row.created_at
  };
}

/* CSRF guard: JSON + same-origin mutations only */
export function sameOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch (e) { return false; }
}

export async function notify(env, userId, {type, title, body = null, link = null}) {
  await env.DB.prepare('INSERT INTO notifications (id, user_id, type, title, body, link, read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)')
    .bind(uid('ntf'), userId, type, title, body, link, nowISO()).run();
}
