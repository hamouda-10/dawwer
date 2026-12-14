/* DAWWER — مستقل: جلسة أدمن منفصلة تمامًا عن حسابات المستخدمين */
import {
  json, fail, nowISO, uid, readJSON, str, clientIP, rateLimit, randomToken, sha256Hex
} from './util.js';

const ADMIN_COOKIE = 'dw_admin';
const ITER = 25000;

async function pbkdf2(password, salt, iterations) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'PBKDF2', salt: enc.encode(salt), iterations, hash: 'SHA-256'}, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function auditAuth(env, action, detail, ip) {
  try {
    await env.DB.prepare('INSERT INTO admin_audit (id, action, detail, ip, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(uid('aad'), action, (detail || '').slice(0, 200), ip || '', nowISO()).run();
  } catch (e) {}
}

export function readAdminCookie(request) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === ADMIN_COOKIE) return rest.join('=');
  }
  return null;
}

export async function adminSession(env, request) {
  const token = readAdminCookie(request);
  if (!token) return null;
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(`SELECT a.id, a.username, a.disabled, s.expires_at
    FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_id WHERE s.token_hash = ?`).bind(hash).first();
  if (!row) return null;
  if (row.disabled) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(hash).run();
    return null;
  }
  return {id: row.id, username: row.username};
}

function sessionCookie(token, maxAge) {
  return `${ADMIN_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}

export async function sessionInfo(ctx) {
  const {env, request} = ctx;
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM admin_users').first();
  const admin = await adminSession(env, request);
  return json({setup_required: (count?.n || 0) === 0, admin: admin || null});
}

/* إعداد أول مرة: يشتغل بس لو مفيش أي أدمن متسجل */
export async function setup(ctx) {
  const {env, request} = ctx;
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM admin_users').first();
  if ((count?.n || 0) > 0) return fail('الأدمن متسجل بالفعل', 409);
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const username = str(data.username, {min: 3, max: 32});
  const password = typeof data.password === 'string' ? data.password : '';
  if (!username || !/^[a-zA-Z0-9._-]+$/.test(username)) return fail('اسم المستخدم 3-32 حرف إنجليزي/أرقام', 422);
  if (password.length < 10) return fail('الباسورد لازم 10 حروف على الأقل', 422);
  const salt = randomToken(16);
  const hash = await pbkdf2(password, salt, ITER);
  const id = uid('adm');
  await env.DB.prepare('INSERT INTO admin_users (id, username, password_hash, salt, iterations, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, username.toLowerCase(), hash, salt, ITER, nowISO()).run();
  await auditAuth(env, 'admin.setup', username, clientIP(request));
  const token = randomToken(32);
  await env.DB.prepare('INSERT INTO admin_sessions (token_hash, admin_id, created_at, expires_at, ip) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), id, nowISO(), new Date(Date.now() + 8 * 3600 * 1000).toISOString(), clientIP(request)).run();
  return json({ok: true, admin: {username}}, 201, {'set-cookie': sessionCookie(token, 8 * 3600)});
}

export async function login(ctx) {
  const {env, request} = ctx;
  const ip = clientIP(request);
  const rlIp = await rateLimit(env, 'adminlogin:' + ip, 8, 900);
  if (!rlIp.ok) {
    await auditAuth(env, 'admin.login.blocked', 'ip rate limit', ip);
    return fail('محاولات كتير — استنى ربع ساعة وجرّب تاني', 429);
  }
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const username = str(data.username, {max: 32});
  const password = typeof data.password === 'string' ? data.password : '';
  if (!username || !password) return fail('اكتب اسم المستخدم والباسورد', 422);
  const rlUser = await rateLimit(env, 'adminlogin:u:' + username.toLowerCase(), 6, 900);
  if (!rlUser.ok) {
    await auditAuth(env, 'admin.login.blocked', username, ip);
    return fail('الحساب مقفول مؤقتًا بعد محاولات كتير — استنى ربع ساعة', 429);
  }
  const row = await env.DB.prepare('SELECT * FROM admin_users WHERE username = ?').bind(username.toLowerCase()).first();
  if (!row || row.disabled) {
    await auditAuth(env, 'admin.login.fail', username, ip);
    return fail('اسم المستخدم أو الباسورد غلط', 401);
  }
  const hash = await pbkdf2(password, row.salt, row.iterations || ITER);
  if (hash !== row.password_hash) {
    await auditAuth(env, 'admin.login.fail', username, ip);
    return fail('اسم المستخدم أو الباسورد غلط', 401);
  }
  const token = randomToken(32);
  await env.DB.prepare('INSERT INTO admin_sessions (token_hash, admin_id, created_at, expires_at, ip) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256Hex(token), row.id, nowISO(), new Date(Date.now() + 8 * 3600 * 1000).toISOString(), ip).run();
  await auditAuth(env, 'admin.login.ok', username, ip);
  return json({ok: true, admin: {username: row.username}}, 200, {'set-cookie': sessionCookie(token, 8 * 3600)});
}

export async function logout(ctx) {
  const {env, request} = ctx;
  const token = readAdminCookie(request);
  if (token) await env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
  return json({ok: true}, 200, {'set-cookie': `${ADMIN_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`});
}

/* تغيير الباسورد (لازم جلسة أدمن) */
export async function changePassword(ctx) {
  const {env, request} = ctx;
  const admin = await adminSession(env, request);
  if (!admin) return fail('مش مسجل دخول كأدمن', 401);
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const current = typeof data.current === 'string' ? data.current : '';
  const next = typeof data.password === 'string' ? data.password : '';
  if (next.length < 10) return fail('الباسورد الجديد لازم 10 حروف على الأقل', 422);
  const row = await env.DB.prepare('SELECT * FROM admin_users WHERE id = ?').bind(admin.id).first();
  const hash = await pbkdf2(current, row.salt, row.iterations || ITER);
  if (hash !== row.password_hash) {
    await auditAuth(env, 'admin.password.fail', admin.username, clientIP(request));
    return fail('الباسورد الحالي غلط', 401);
  }
  const salt = randomToken(16);
  const newHash = await pbkdf2(next, salt, ITER);
  await env.DB.prepare('UPDATE admin_users SET password_hash = ?, salt = ?, iterations = ? WHERE id = ?')
    .bind(newHash, salt, ITER, admin.id).run();
  await env.DB.prepare('DELETE FROM admin_sessions WHERE admin_id = ?').bind(admin.id).run();
  await auditAuth(env, 'admin.password.changed', admin.username, clientIP(request));
  return json({ok: true, reauth: true}, 200, {'set-cookie': `${ADMIN_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`});
}
