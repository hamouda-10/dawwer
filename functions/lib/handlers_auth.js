/* DAWWER API — auth, reports, photos, stats */
import {
  json, fail, nowISO, uid, randomToken, sha256Hex, hashPassword, verifyPassword, hashAnswer, verifyAnswer,
  readJSON, str, oneOf, num, clientIP, rateLimit, createSession, currentUser, publicUser,
  sessionCookie, clearCookie, readCookie, SESSION_COOKIE, sameOrigin, notify, timingSafeEqual, hmacHex
} from './util.js';
import {scorePair, jitterCoords} from './match.js';

const CATEGORIES = ['phone','wallet','keys','bag','docs','pet','watch','glasses','audio','other'];
const KINDS = ['lost','found'];

export function publicReport(row) {
  return {
    id: row.id, kind: row.kind, category: row.category, title: row.title, description: row.description,
    color: row.color || null, area: row.area || null,
    gov: row.gov || null, city: row.city || null, village: row.village || null,
    approx: {lat: row.approx_lat, lng: row.approx_lng},
    event_date: row.event_date, created_at: row.created_at, status: row.status,
    photo: row.photo_id ? '/api/photos/' + row.photo_id : null,
    questions_count: row.questions_count != null ? row.questions_count : 0,
    photos: row.photo_count || (row.photo_id ? 1 : 0),
    match: row.match_score != null ? {score: row.match_score, parts: row.match_parts, km: row.match_km, days: row.match_days} : undefined
  };
}
export function ownerReport(row, questions) {
  return {
    ...publicReport(row),
    place: row.place_label || null,
    exact: {lat: row.lat, lng: row.lng},
    code: row.code,
    moderation: row.moderation,
    questions: (questions || []).map(q => ({prompt: q.prompt, position: q.position}))
  };
}

const REPORT_SELECT = `SELECT r.*,
  (SELECT p.id FROM photos p WHERE p.report_id = r.id ORDER BY p.position LIMIT 1) AS photo_id,
  (SELECT COUNT(*) FROM photos p WHERE p.report_id = r.id) AS photo_count,
  (SELECT COUNT(*) FROM report_questions q WHERE q.report_id = r.id) AS questions_count
  FROM reports r`;

/* ---------------- auth ---------------- */
export async function register(ctx) {
  const {env, request} = ctx;
  const rl = await rateLimit(env, 'register:' + clientIP(request), 6, 3600);
  if (!rl.ok) return fail('محاولات كتير — استنى شوية وجرّب تاني', 429, {'retry-after': String(rl.retryAfter || 600)});
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);

  const handle = str(data.handle, {min: 3, max: 24});
  const display = str(data.display_name, {min: 2, max: 40});
  const password = typeof data.password === 'string' ? data.password : '';
  const area = data.area ? oneOf(data.area, ['mohandessin','downtown','nasr','maadi','zamalek','heliopolis','dokki','october','zayed','madinaty','tagamoa','giza','shubra','alexandria']) : null;
  const gov = str(data.gov, {max: 80});
  const city = str(data.city, {max: 80});
  const village = str(data.village, {max: 80});

  if (!handle || !/^[a-z0-9_.-]+$/i.test(handle)) return fail('اسم المستخدم 3-24 حرف إنجليزي/أرقام (ونقطة أو شرطة كمان مسموحة)', 422);
  if (!display) return fail('اكتب الاسم اللي هيظهر', 422);
  if (password.length < 8 || password.length > 200) return fail('الباسورد لازم 8 حروف على الأقل', 422);

  const taken = await env.DB.prepare('SELECT id FROM users WHERE handle = ?').bind(handle.toLowerCase()).first();
  if (taken) return fail('اسم المستخدم ده محجوز — جرّب غيره', 409);

  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();
  const role = (count?.n || 0) === 0 ? 'admin' : 'user';
  const id = uid('usr');
  const passwordHash = await hashPassword(password);
  await env.DB.prepare('INSERT INTO users (id, handle, display_name, password_hash, role, area, notify, created_at, last_seen_at, gov, city, village) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)')
    .bind(id, handle.toLowerCase(), display, passwordHash, role, area, nowISO(), nowISO(), gov, city, village).run();
  const token = await createSession(env, id, request);
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  return json({user: publicUser(user), first_admin: role === 'admin'}, 201, {'set-cookie': sessionCookie(token)});
}

export async function login(ctx) {
  const {env, request} = ctx;
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const handle = str(data.handle, {min: 3, max: 24});
  const password = typeof data.password === 'string' ? data.password : '';
  if (!handle || !password) return fail('اكتب اسم المستخدم والباسورد', 422);

  const rlIp = await rateLimit(env, 'login:' + clientIP(request), 20, 900);
  const rlUser = await rateLimit(env, 'login:' + handle.toLowerCase(), 8, 900);
  if (!rlIp.ok || !rlUser.ok) return fail('محاولات كتير — استنى كام دقيقة وجرّب تاني', 429);

  const user = await env.DB.prepare('SELECT * FROM users WHERE handle = ?').bind(handle.toLowerCase()).first();
  if (!user) return fail('الاسم أو كلمة السر غلط', 401);
  if (user.disabled) return fail('الحساب ده موقوف، كلّم الإدارة', 403);
  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) return fail('اسم المستخدم أو الباسورد غلط', 401);
  await env.DB.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').bind(nowISO(), user.id).run();
  const token = await createSession(env, user.id, request);
  return json({user: publicUser(user)}, 200, {'set-cookie': sessionCookie(token)});
}

export async function logout(ctx) {
  const {env, request} = ctx;
  const token = readCookie(request, SESSION_COOKIE);
  if (token) {
    const tokenHash = await sha256Hex(token);
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
  }
  return json({ok: true}, 200, {'set-cookie': clearCookie()});
}

export async function me(ctx) {
  if (!ctx.user) return json({user: null});
  const unread = await ctx.env.DB.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0').bind(ctx.user.id).first();
  return json({user: publicUser(ctx.user), unread: unread?.n || 0});
}

/* ---------------- reports ---------------- */
export async function listReports(ctx) {
  const {env, url} = ctx;
  const kind = oneOf(url.searchParams.get('kind'), KINDS);
  const cat = oneOf(url.searchParams.get('cat'), CATEGORIES);
  const area = str(url.searchParams.get('area'), {max: 30});
  const gov = str(url.searchParams.get('gov'), {max: 60});
  const q = str(url.searchParams.get('q'), {max: 80});
  const days = num(url.searchParams.get('days'), {min: 1, max: 365});
  const limit = Math.min(num(url.searchParams.get('limit'), {min: 1, max: 60}) || 24, 60);
  const cursor = str(url.searchParams.get('cursor'), {max: 40});

  const where = ["r.moderation = 'ok'", "r.status != 'closed'"];
  const binds = [];
  if (kind) { where.push('r.kind = ?'); binds.push(kind); }
  if (cat) { where.push('r.category = ?'); binds.push(cat); }
  if (area) { where.push('r.area = ?'); binds.push(area); }
  if (gov) { where.push('r.gov = ?'); binds.push(gov); }
  if (days) { where.push('r.created_at >= ?'); binds.push(new Date(Date.now() - days * 86400000).toISOString()); }
  if (cursor) { where.push('r.created_at < ?'); binds.push(cursor); }
  if (q) { where.push('(r.title LIKE ? OR r.description LIKE ? OR r.place_label LIKE ?)'); const like = '%' + q + '%'; binds.push(like, like, like); }

  const sql = `${REPORT_SELECT} WHERE ${where.join(' AND ')} ORDER BY r.created_at DESC LIMIT ?`;
  const {results} = await env.DB.prepare(sql).bind(...binds, limit + 1).all();
  const rows = results || [];
  const nextCursor = rows.length > limit ? rows[limit - 1].created_at : null;
  return json({reports: rows.slice(0, limit).map(publicReport), next_cursor: nextCursor});
}

export async function addQuestions(ctx) {
  const {env, params, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const row = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(params.id).first();
  if (!row) return fail('البلاغ مش موجود', 404);
  if (row.user_id !== user.id) return fail('ده مش بلاغك', 403);
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const list = Array.isArray(data.questions) ? data.questions.slice(0, 3) : [];
  const clean = [];
  for (const q of list) {
    const prompt = str(q.prompt, {min: 5, max: 120});
    const answer = str(q.answer, {min: 2, max: 120});
    if (prompt && answer) clean.push({prompt, answer});
  }
  if (clean.length < 2) return fail('لازم سؤالين على الأقل بإجاباتهم', 422);
  await env.DB.prepare('DELETE FROM report_questions WHERE report_id = ?').bind(row.id).run();
  let pos = 0;
  for (const q of clean) {
    const salt = randomToken(12);
    await env.DB.prepare('INSERT INTO report_questions (id, report_id, prompt, answer_hash, salt, position) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(uid('q'), row.id, q.prompt, await hashAnswer(q.answer, salt), salt, pos++).run();
  }
  return json({ok: true, count: clean.length});
}

export async function getReport(ctx) {
  const {env, params, user} = ctx;
  const row = await env.DB.prepare(`${REPORT_SELECT} WHERE r.id = ?`).bind(params.id).first();
  if (!row) return fail('البلاغ مش موجود', 404);
  if (row.moderation !== 'ok' && (!user || (user.id !== row.user_id && user.role !== 'admin'))) return fail('البلاغ مش موجود', 404);
  const owner = await env.DB.prepare('SELECT id, handle, display_name, rating_sum, rating_count, created_at FROM users WHERE id = ?').bind(row.user_id).first();
  const base = {report: publicReport(row), owner: publicUser(owner)};
  if (user && user.id !== row.user_id) {
    const {results: prompts} = await env.DB.prepare('SELECT prompt, position FROM report_questions WHERE report_id = ? ORDER BY position').bind(row.id).all();
    base.questions = prompts || [];
  }
  if (user && (user.id === row.user_id || user.role === 'admin')) {
    const {results: qs} = await env.DB.prepare('SELECT prompt, position FROM report_questions WHERE report_id = ? ORDER BY position').bind(row.id).all();
    base.mine = ownerReport(row, qs);
  }
  return json(base);
}

export async function createReport(ctx) {
  const {env, request, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const rl = await rateLimit(env, 'report:' + user.id, 12, 3600);
  if (!rl.ok) return fail('عملت بلاغات كتير في وقت قصير — جرّب بعد شوية', 429);

  const {data, error} = await readJSON(request, 1200000);
  if (error) return fail(error, 400);

  const kind = oneOf(data.kind, KINDS);
  const category = oneOf(data.category, CATEGORIES);
  const title = str(data.title, {min: 4, max: 90});
  const description = str(data.description, {min: 10, max: 900});
  const color = str(data.color, {max: 30});
  const gov = str(data.gov, {max: 60});
  const city = str(data.city, {max: 60});
  const village = str(data.village, {max: 90});
  const area = str(data.area, {max: 60}) || village || city;
  const place = str(data.place, {max: 140});
  const lat = num(data.lat, {min: -90, max: 90});
  const lng = num(data.lng, {min: -180, max: 180});
  const eventDate = str(data.event_date, {max: 10});
  if (!kind || !category || !title || !description) return fail('كمّل نوع البلاغ والتصنيف والعنوان والوصف', 422);
  if (!area) return fail('اختار المكان الأول', 422);
  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return fail('حدد تاريخ الحادثة', 422);

  const questions = Array.isArray(data.questions) ? data.questions.slice(0, 3) : [];
  const cleanQuestions = [];
  for (const q of questions) {
    const prompt = str(q.prompt, {min: 5, max: 120});
    const answer = str(q.answer, {min: 2, max: 120});
    if (prompt && answer) cleanQuestions.push({prompt, answer});
  }
  /* أسئلة إثبات الملكية اختيارية تمامًا — المحادثة هي وسيلة الإثبات الأساسية */

  const photos = Array.isArray(data.photos) ? data.photos.slice(0, 2) : [];
  const cleanPhotos = [];
  for (const p of photos) {
    const value = typeof p === 'string' ? p : '';
    const m = value.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) continue;
    const bytes = Math.floor(m[2].length * 3 / 4);
    if (bytes > 320000) continue;
    cleanPhotos.push({mime: m[1], data: m[2], bytes});
  }

  const id = uid('rpt');
  const approx = jitterCoords(lat, lng);
  const code = 'DW-' + randomToken(3).slice(0, 4).toUpperCase();
  const statements = [
    env.DB.prepare(`INSERT INTO reports (id, user_id, kind, category, title, description, color, area, gov, city, village, place_label, lat, lng, approx_lat, approx_lng, event_date, status, moderation, code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 'ok', ?, ?)`)
      .bind(id, user.id, kind, category, title, description, color, area, gov, city, village, place, lat, lng, approx.lat, approx.lng, eventDate, code, nowISO())
  ];
  for (let i = 0; i < cleanQuestions.length; i++) {
    const q = cleanQuestions[i];
    const salt = randomToken(12);
    const answerHash = await hashAnswer(q.answer, salt);
    statements.push(env.DB.prepare('INSERT INTO report_questions (id, report_id, prompt, answer_hash, salt, position) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(uid('q'), id, q.prompt, answerHash, salt, i));
  }
  for (let i = 0; i < cleanPhotos.length; i++) {
    const p = cleanPhotos[i];
    statements.push(env.DB.prepare('INSERT INTO photos (id, report_id, mime, data, bytes, position) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(uid('ph'), id, p.mime, p.data, p.bytes, i));
  }
  await env.DB.batch(statements);

  const matches = await computeMatches(env, {id, user_id: user.id, kind, category, title, description, color, lat, lng, event_date: eventDate});
  if (matches.length) {
    await notify(env, user.id, {
      type: 'match', title: `لقينا ${matches.length} ${matches.length === 1 ? 'بلاغ قريب' : 'بلاغات قريبة'} من بلاغك`,
      body: title, link: `#/matches`
    });
  }
  const row = await env.DB.prepare(`${REPORT_SELECT} WHERE r.id = ?`).bind(id).first();
  return json({report: publicReport(row), code, matches: matches.slice(0, 4)}, 201);
}

async function computeMatches(env, report) {
  const {results} = await env.DB.prepare(`${REPORT_SELECT} WHERE r.kind != ? AND r.status = 'open' AND r.moderation = 'ok' AND r.id != ? LIMIT 400`)
    .bind(report.kind, report.id).all();
  const scored = (results || []).map(row => {
    const m = scorePair(report, row);
    return {...publicReport(row), match_score: m.score, match_parts: m.parts, match_km: m.km, match_days: m.days, score: m.score};
  }).filter(r => r.match_score >= 40).sort((a, b) => b.match_score - a.match_score);
  return scored;
}

export async function reportMatches(ctx) {
  const {env, params, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const report = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(params.id).first();
  if (!report) return fail('البلاغ مش موجود', 404);
  if (report.user_id !== user.id) return fail('صاحب البلاغ بس اللي يشوف المطابقات', 403);
  const matches = await computeMatches(env, report);
  return json({matches: matches.slice(0, 12)});
}

export async function patchReport(ctx) {
  const {env, params, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const row = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(params.id).first();
  if (!row) return fail('البلاغ مش موجود', 404);
  if (row.user_id !== user.id && user.role !== 'admin') return fail('ده مش بلاغك', 403);
  if (data.status === 'closed') {
    await env.DB.prepare("UPDATE reports SET status = 'closed', closed_at = ? WHERE id = ?").bind(nowISO(), row.id).run();
    return json({ok: true});
  }
  return fail('التعديل ده مش مدعوم', 422);
}

export async function deleteReport(ctx) {
  const {env, params, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const row = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(params.id).first();
  if (!row) return fail('البلاغ مش موجود', 404);
  if (row.user_id !== user.id && user.role !== 'admin') return fail('ده مش بلاغك', 403);
  const openThread = await env.DB.prepare('SELECT id FROM threads WHERE (report_id = ? OR other_report_id = ?) AND status != \'delivered\' LIMIT 1')
    .bind(row.id, row.id).first();
  if (openThread) return fail('فيه محادثة مفتوحة على البلاغ ده — اقفلها بعد التسليم بدل الحذف', 409);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM photos WHERE report_id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM report_questions WHERE report_id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM reports WHERE id = ?').bind(row.id)
  ]);
  return json({ok: true});
}

export async function myReports(ctx) {
  const {env, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {results} = await env.DB.prepare(`${REPORT_SELECT} WHERE r.user_id = ? ORDER BY r.created_at DESC LIMIT 100`).bind(user.id).all();
  const rows = results || [];
  const withMatches = [];
  for (const row of rows) {
    let count = 0;
    if (row.status !== 'closed') {
      const {results: pool} = await env.DB.prepare(`${REPORT_SELECT} WHERE r.kind != ? AND r.status = 'open' AND r.moderation = 'ok' LIMIT 400`).bind(row.kind).all();
      count = (pool || []).filter(other => scorePair(row, other).score >= 40).length;
    }
    const thread = await env.DB.prepare('SELECT id FROM threads WHERE report_id = ? OR other_report_id = ? ORDER BY created_at DESC LIMIT 1').bind(row.id, row.id).first();
    withMatches.push({...ownerReport(row), matches: count, thread_id: thread ? thread.id : null});
  }
  return json({reports: withMatches});
}

/* ---------------- photos ---------------- */
export async function getPhoto(ctx) {
  const {env, params, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const row = await env.DB.prepare('SELECT p.mime, p.data, p.report_id, r.user_id AS owner FROM photos p JOIN reports r ON r.id = p.report_id WHERE p.id = ?')
    .bind(params.id).first();
  if (!row) return fail('الصورة مش موجودة', 404);
  if (row.owner !== user.id) {
    /* مسموح كمان للطرف التاني في محادثة على نفس البلاغ */
    const t = await env.DB.prepare('SELECT 1 AS ok FROM threads WHERE (user_a = ? OR user_b = ?) AND (report_id = ? OR other_report_id = ?) LIMIT 1')
      .bind(user.id, user.id, row.report_id, row.report_id).first();
    if (!t) return fail('الصورة دي مش متاحة لحسابك', 403);
  }
  const binary = Uint8Array.from(atob(row.data), c => c.charCodeAt(0));
  return new Response(binary, {
    headers: {
      'content-type': row.mime,
      'cache-control': 'private, max-age=300',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'"
    }
  });
}

export async function patchMe(ctx) {
  const {env, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const display = str(data.display_name, {min: 2, max: 40}) || user.display_name;
  const gov = str(data.gov, {max: 80}) || user.gov || null;
  const city = str(data.city, {max: 80}) || user.city || null;
  const village = str(data.village, {max: 80}) || user.village || null;
  await env.DB.prepare('UPDATE users SET display_name = ?, gov = ?, city = ?, village = ? WHERE id = ?')
    .bind(display, gov, city, village, user.id).run();
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
  return json({user: publicUser(row)});
}

/* ---------------- profile picture (stored in D1, served only to signed-in users) ---------------- */
const AVATAR_MAX_BYTES = 320 * 1024;

export async function postAvatar(ctx) {
  const {env, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const rl = await rateLimit(env, 'avatar:' + user.id, 12, 900);
  if (!rl.ok) return fail('محاولات كتير، استنى شوية وجرّب تاني', 429);
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const raw = typeof data.dataUrl === 'string' ? data.dataUrl : '';
  const m = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(raw);
  if (!m) return fail('الصورة مش مقبولة، جرّب تصوير تاني', 400);
  const mime = m[1] === 'jpg' ? 'image/jpeg' : 'image/' + m[1];
  const b64 = m[2].replace(/\s+/g, '');
  const bytes = Math.floor(b64.length * 3 / 4);
  if (bytes > AVATAR_MAX_BYTES) return fail('الصورة كبيرة أوي، جرّب تصوير تاني', 413);
  if (bytes < 800) return fail('الصورة فاضية، جرّب تصوير تاني', 400);
  const now = nowISO();
  await env.DB.prepare(`INSERT INTO avatars (user_id, mime, bytes, data, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET mime = excluded.mime, bytes = excluded.bytes, data = excluded.data, updated_at = excluded.updated_at`)
    .bind(user.id, mime, bytes, b64, now).run();
  await env.DB.prepare('UPDATE users SET avatar_at = ? WHERE id = ?').bind(now, user.id).run();
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
  return json({ok: true, user: publicUser(row)});
}

export async function deleteAvatar(ctx) {
  const {env, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  await env.DB.prepare('DELETE FROM avatars WHERE user_id = ?').bind(user.id).run();
  await env.DB.prepare('UPDATE users SET avatar_at = NULL WHERE id = ?').bind(user.id).run();
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
  return json({ok: true, user: publicUser(row)});
}

export async function getAvatar(ctx) {
  const {env, params, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  if (params.id !== user.id) {
    const t = await env.DB.prepare('SELECT 1 AS ok FROM threads WHERE (user_a = ? AND user_b = ?) OR (user_a = ? AND user_b = ?) LIMIT 1')
      .bind(user.id, params.id, params.id, user.id).first();
    if (!t) return fail('الصورة دي مش متاحة لحسابك', 403);
  }
  const row = await env.DB.prepare('SELECT mime, data FROM avatars WHERE user_id = ?').bind(params.id).first();
  if (!row) return new Response('not found', {status: 404});
  const binary = Uint8Array.from(atob(row.data), c => c.charCodeAt(0));
  return new Response(binary, {
    headers: {
      'content-type': row.mime,
      'cache-control': 'private, max-age=300',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'"
    }
  });
}

/* ---------------- face verification (product-level, not government ID) ---------------- */
function cleanDescriptor(input) {
  if (!Array.isArray(input) || input.length !== 128) return null;
  const out = [];
  for (const v of input) {
    const n = Number(v);
    if (!isFinite(n)) return null;
    out.push(Math.round(n * 10000) / 10000);
  }
  return out;
}

export async function saveFace(ctx) {
  const {env, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  if (data.consent !== true) return fail('لازم توافق على استخدام الكاميرا والوش الأول', 422);
  const desc = cleanDescriptor(data.descriptor);
  if (!desc) return fail('البيانات اللي وصلت مش مظبوطة، جرّب تاني', 422);
  await env.DB.prepare('UPDATE users SET face_descriptor = ?, face_consent_at = ?, face_verified_at = ? WHERE id = ?')
    .bind(JSON.stringify(desc), nowISO(), nowISO(), user.id).run();
  return json({ok: true, enrolled: true});
}

export async function deleteFace(ctx) {
  const {env, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  await env.DB.prepare('UPDATE users SET face_descriptor = NULL, face_consent_at = NULL, face_verified_at = NULL WHERE id = ?').bind(user.id).run();
  return json({ok: true, deleted: true});
}

export async function faceStatus(ctx) {
  const {env, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const row = await env.DB.prepare('SELECT face_descriptor, face_consent_at, face_verified_at FROM users WHERE id = ?').bind(user.id).first();
  return json({enrolled: !!(row && row.face_descriptor), consent_at: row ? row.face_consent_at : null, verified_at: row ? row.face_verified_at : null});
}

export async function checkFace(ctx) {
  const {env, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const desc = cleanDescriptor(data.descriptor);
  if (!desc) return fail('البيانات اللي وصلت مش مظبوطة، جرّب تاني', 422);
  const row = await env.DB.prepare('SELECT face_descriptor FROM users WHERE id = ?').bind(user.id).first();
  if (!row || !row.face_descriptor) return fail('مسجّلتش وشك قبل كده — سجّله من صفحة حسابك الأول', 409);
  const stored = JSON.parse(row.face_descriptor);
  let sum = 0;
  for (let i = 0; i < 128; i++) { const d = stored[i] - desc[i]; sum += d * d; }
  const distance = Math.sqrt(sum);
  const match = distance < 0.6;
  if (match) await env.DB.prepare('UPDATE users SET face_verified_at = ? WHERE id = ?').bind(nowISO(), user.id).run();
  return json({match, distance: Math.round(distance * 1000) / 1000});
}

/* ---------------- Google OAuth (Sign in with Google) ---------------- */
/* state موقّع بـHMAC: مش محتاج كوكي خالص، فمفيش فشل بسبب كوكي ضايع أو محاولة مكررة */
function oauthKey(env) {
  return String(env.GOOGLE_CLIENT_SECRET || env.GOOGLE_CLIENT_ID || 'dawwer-oauth');
}
async function signState(env) {
  const ts = Date.now().toString(36);
  const mac = await hmacHex(oauthKey(env), ts);
  return ts + '.' + mac.slice(0, 24);
}
async function checkState(env, state) {
  if (!state) return false;
  const parts = String(state).split('.');
  if (parts.length !== 2) return false;
  const ts = parseInt(parts[0], 36);
  if (!ts || Math.abs(Date.now() - ts) > 15 * 60 * 1000) return false;
  const expect = await hmacHex(oauthKey(env), parts[0]);
  return timingSafeEqual(parts[1], expect.slice(0, 24));
}

export async function googleStart(ctx) {
  const {env, request} = ctx;
  const url = new URL(request.url);
  const id = env.GOOGLE_CLIENT_ID;
  if (!id) return fail('الدخول بجوجل مش متظبط على النسخة دي', 503);
  const state = await signState(env);
  const redirect = url.origin + '/api/auth/google/callback';
  const q = new URLSearchParams({
    client_id: id, redirect_uri: redirect, response_type: 'code',
    scope: 'openid email profile', state, prompt: 'select_account', access_type: 'online'
  });
  return new Response(null, {
    status: 302,
    headers: {
      location: 'https://accounts.google.com/o/oauth2/v2/auth?' + q.toString(),
      'set-cookie': `dw_oauth=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=900`
    }
  });
}

export async function googleCallback(ctx) {
  const {env, request} = ctx;
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  if (url.searchParams.get('error')) return Response.redirect(url.origin + '/#/login?google=cancelled', 302);
  const stateOk = await checkState(env, state);
  if (!code || !stateOk) return fail('الدخول بجوجل فشل — ابدأ من جديد من صفحة الدخول', 400);
  const id = env.GOOGLE_CLIENT_ID, secret = env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) return fail('الدخول بجوجل مش متظبط على النسخة دي', 503);
  const redirect = url.origin + '/api/auth/google/callback';

  const tr = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {'content-type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code'})
  });
  if (!tr.ok) return fail('الدخول بجوجل فشل — جرّب تاني', 502);
  const tj = await tr.json();
  const ur = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {headers: {authorization: 'Bearer ' + tj.access_token}});
  if (!ur.ok) return fail('مقدرناش نجيب بيانات حساب جوجل — جرّب تاني', 502);
  const g = await ur.json();
  if (!g.sub) return fail('حساب جوجل رجّع بيانات ناقصة — جرّب تاني', 502);
  const email = (g.email || '').toLowerCase();
  const emailOk = g.email_verified !== false;

  let user = await env.DB.prepare('SELECT * FROM users WHERE google_sub = ?').bind(g.sub).first();
  if (!user && email && emailOk) {
    user = await env.DB.prepare('SELECT * FROM users WHERE lower(email) = ?').bind(email).first();
    if (user) await env.DB.prepare('UPDATE users SET google_sub = ? WHERE id = ?').bind(g.sub, user.id).run();
  }
  if (!user) {
    /* الأدمن بيدخل من صفحة الإدارة المنفصلة — أي حساب جديد عادي */
    const role = 'user';
    const base = (email.split('@')[0] || 'user').toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 20) || 'user';
    let handle = base;
    for (let i = 1; i < 40; i++) {
      const taken = await env.DB.prepare('SELECT id FROM users WHERE handle = ?').bind(handle).first();
      if (!taken) break;
      handle = (base + i).slice(0, 24);
    }
    const display = (g.name || handle).slice(0, 40);
    const id2 = uid('usr');
    const randomPass = await hashPassword(uid('gp') + uid('gp'));
    await env.DB.prepare('INSERT INTO users (id, handle, display_name, password_hash, role, area, notify, created_at, last_seen_at, email, google_sub) VALUES (?, ?, ?, ?, ?, NULL, 1, ?, ?, ?, ?)')
      .bind(id2, handle, display, randomPass, role, nowISO(), nowISO(), email || null, g.sub).run();
    user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id2).first();
  } else {
    await env.DB.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').bind(nowISO(), user.id).run();
  }
  const token = await createSession(env, user.id, request);
  const headers = new Headers();
  headers.set('location', url.origin + (user.gov ? '/#/' : '/#/profile?welcome=1'));
  headers.append('set-cookie', sessionCookie(token));
  headers.append('set-cookie', 'dw_oauth=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  return new Response(null, {status: 302, headers});
}

/* ---------------- stats ---------------- */
export async function stats(ctx) {
  const {env} = ctx;
  const [reports, delivered, users] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE moderation = 'ok'").first(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE status = 'closed'").first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()
  ]);
  const areas = await env.DB.prepare("SELECT COUNT(DISTINCT area) AS n FROM reports WHERE moderation = 'ok' AND area IS NOT NULL").first();
  return json({reports: reports?.n || 0, returned: delivered?.n || 0, users: users?.n || 0, areas: areas?.n || 0, google_ready: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET)});
}


/* grouped matches for every open report the signed-in user owns */
export async function myMatches(ctx) {
  const {env, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {results: mine} = await env.DB.prepare(`${REPORT_SELECT} WHERE r.user_id = ? AND r.status != 'closed' ORDER BY r.created_at DESC LIMIT 20`).bind(user.id).all();
  const groups = [];
  for (const report of mine || []) {
    const {results: pool} = await env.DB.prepare(`${REPORT_SELECT} WHERE r.kind != ? AND r.status = 'open' AND r.moderation = 'ok' LIMIT 400`).bind(report.kind).all();
    const matches = (pool || []).map(row => {
      const m = scorePair(report, row);
      return {...publicReport(row), match: {score: m.score, parts: m.parts, km: m.km, days: m.days}};
    }).filter(x => x.match.score >= 40).sort((a, b) => b.match.score - a.match.score).slice(0, 6);
    if (matches.length) groups.push({report: publicReport(report), matches});
  }
  return json({groups});
}
