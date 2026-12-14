/* DAWWER API — admin panel (server-enforced, audited) */
import {json, fail, nowISO, uid, readJSON, str, clientIP, rateLimit, publicUser} from './util.js';
import {adminSession} from './handlers_adminauth.js';
import {publicReport} from './handlers_auth.js';

async function guard(ctx) {
  const {env, request} = ctx;
  const admin = await adminSession(env, request);
  if (!admin) return {error: fail('لازم تسجل دخول كأدمن', 401)};
  const rl = await rateLimit(env, 'admin:' + admin.id, 300, 900);
  if (!rl.ok) return {error: fail('محاولات كتير، استنى شوية', 429)};
  return {user: {id: admin.id, handle: admin.username, role: 'admin'}};
}

async function audit(env, admin, action, target, detail) {
  try {
    await env.DB.prepare('INSERT INTO audit_log (id, admin_id, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(uid('aud'), admin.id, action, target || '', (detail || '').slice(0, 400), nowISO()).run();
  } catch (e) {}
}

/* ---------- reports ---------- */
export async function adminReports(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env, request} = ctx;
  const url = new URL(request.url);
  const q = str(url.searchParams.get('q'), {max: 60}) || '';
  const status = url.searchParams.get('status') || '';
  const mod = url.searchParams.get('moderation') || '';
  const gov = url.searchParams.get('gov') || '';
  const cat = url.searchParams.get('category') || '';
  let sql = `SELECT r.*, (SELECT p.id FROM photos p WHERE p.report_id = r.id ORDER BY p.position LIMIT 1) AS photo_id,
    (SELECT COUNT(*) FROM threads t WHERE t.report_id = r.id OR t.other_report_id = r.id) AS threads
    FROM reports r WHERE 1=1`;
  const binds = [];
  if (q) { sql += ' AND (r.title LIKE ? OR r.description LIKE ? OR r.code LIKE ?)'; binds.push('%' + q + '%', '%' + q + '%', '%' + q + '%'); }
  if (status) { sql += ' AND r.status = ?'; binds.push(status); }
  if (mod) { sql += ' AND r.moderation = ?'; binds.push(mod); }
  if (gov) { sql += ' AND r.gov = ?'; binds.push(gov); }
  if (cat) { sql += ' AND r.category = ?'; binds.push(cat); }
  sql += ' ORDER BY r.created_at DESC LIMIT 200';
  const {results} = await env.DB.prepare(sql).bind(...binds).all();
  return json({reports: (results || []).map(r => ({...publicReport(r), moderation: r.moderation, status: r.status, user_id: r.user_id, threads: r.threads}))});
}

export async function adminReportPatch(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env, params, request} = ctx;
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const row = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(params.id).first();
  if (!row) return fail('البلاغ مش موجود', 404);
  const sets = [], binds = [];
  const title = str(data.title, {min: 4, max: 90});
  const desc = str(data.description, {min: 10, max: 900});
  const category = str(data.category, {max: 30});
  const status = str(data.status, {max: 20});
  const moderation = str(data.moderation, {max: 20});
  const gov = str(data.gov, {max: 80}), city = str(data.city, {max: 80}), village = str(data.village, {max: 80});
  const place = str(data.place, {max: 140});
  if (title) { sets.push('title = ?'); binds.push(title); }
  if (desc) { sets.push('description = ?'); binds.push(desc); }
  if (category) { sets.push('category = ?'); binds.push(category); }
  if (status && ['open', 'closed'].includes(status)) { sets.push('status = ?'); binds.push(status); }
  if (moderation && ['ok', 'hidden', 'flagged'].includes(moderation)) { sets.push('moderation = ?'); binds.push(moderation); }
  if (gov) { sets.push('gov = ?'); binds.push(gov); }
  if (city) { sets.push('city = ?'); binds.push(city); }
  if (village) { sets.push('village = ?'); binds.push(village); }
  if (place) { sets.push('place_label = ?'); binds.push(place); }
  if (!sets.length) return fail('مفيش أي تعديل', 422);
  binds.push(row.id);
  await env.DB.prepare(`UPDATE reports SET ${sets.join(', ')} WHERE id = ?`).bind(...binds).run();
  await audit(env, g.user, 'report.patch', row.id, Object.keys(data).join(','));
  return json({ok: true});
}

export async function adminReportDelete(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env, params} = ctx;
  const row = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(params.id).first();
  if (!row) return fail('البلاغ مش موجود', 404);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM report_questions WHERE report_id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM photos WHERE report_id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM reports WHERE id = ?').bind(row.id)
  ]);
  await audit(env, g.user, 'report.delete', row.id, row.title);
  return json({ok: true});
}

/* ---------- users ---------- */
export async function adminUsers(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env, request} = ctx;
  const url = new URL(request.url);
  const q = str(url.searchParams.get('q'), {max: 60}) || '';
  let sql = `SELECT u.*, (SELECT COUNT(*) FROM reports r WHERE r.user_id = u.id) AS reports FROM users u`;
  const binds = [];
  if (q) { sql += ' WHERE u.handle LIKE ? OR u.display_name LIKE ?'; binds.push('%' + q + '%', '%' + q + '%'); }
  sql += ' ORDER BY u.created_at DESC LIMIT 200';
  const {results} = await env.DB.prepare(sql).bind(...binds).all();
  return json({users: (results || []).map(u => ({...publicUser(u), disabled: !!u.disabled, reports: u.reports, google: !!u.google_sub}))});
}

export async function adminUserPatch(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env, params, request} = ctx;
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(params.id).first();
  if (!row) return fail('المستخدم مش موجود', 404);
  const sets = [], binds = [];
  if (typeof data.disabled === 'boolean') { sets.push('disabled = ?'); binds.push(data.disabled ? 1 : 0); }
  const role = str(data.role, {max: 10});
  if (role && ['admin', 'user'].includes(role)) {
    if (row.id === g.user.id && role !== 'admin') return fail('متقدرش تشيل صلاحية الأدمن من نفسك', 422);
    sets.push('role = ?'); binds.push(role);
  }
  if (!sets.length) return fail('مفيش أي تعديل', 422);
  binds.push(row.id);
  await env.DB.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).bind(...binds).run();
  await audit(env, g.user, 'user.patch', row.id, JSON.stringify(data).slice(0, 200));
  return json({ok: true});
}

export async function adminUserDelete(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env, params} = ctx;
  if (params.id === g.user.id) return fail('متقدرش تحذف حسابك', 422);
  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(params.id).first();
  if (!row) return fail('المستخدم مش موجود', 404);
  /* حذف كامل: المستخدم وكل حاجة متعلقة بيه (بلاغاته، صورها، أسئلتها، محادثاته، رسايله، صور الشات، صورته) */
  const myThreads = 'SELECT id FROM threads WHERE user_a = ? OR user_b = ?';
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM messages WHERE thread_id IN (${myThreads}) OR user_id = ?`).bind(row.id, row.id, row.id),
    env.DB.prepare(`DELETE FROM chat_photos WHERE thread_id IN (${myThreads}) OR user_id = ?`).bind(row.id, row.id, row.id),
    env.DB.prepare('DELETE FROM threads WHERE user_a = ? OR user_b = ?').bind(row.id, row.id),
    env.DB.prepare('DELETE FROM ratings WHERE rater_id = ? OR ratee_id = ?').bind(row.id, row.id),
    env.DB.prepare('DELETE FROM report_questions WHERE report_id IN (SELECT id FROM reports WHERE user_id = ?)').bind(row.id),
    env.DB.prepare('DELETE FROM photos WHERE report_id IN (SELECT id FROM reports WHERE user_id = ?)').bind(row.id),
    env.DB.prepare('DELETE FROM reports WHERE user_id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM avatars WHERE user_id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM notifications WHERE user_id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(row.id)
  ]);
  await audit(env, g.user, 'user.delete', row.id, row.handle);
  return json({ok: true});
}

/* ---------- threads / messages ---------- */
export async function adminThreads(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env} = ctx;
  const {results} = await env.DB.prepare(`
    SELECT t.*, (SELECT COUNT(*) FROM messages m WHERE m.thread_id = t.id) AS msgs,
      (SELECT body FROM messages m WHERE m.thread_id = t.id ORDER BY created_at DESC LIMIT 1) AS last_body
    FROM threads t ORDER BY t.last_message_at DESC LIMIT 100`).all();
  return json({threads: results || []});
}

export async function adminThreadClose(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env, params} = ctx;
  await env.DB.prepare("UPDATE threads SET status = 'delivered' WHERE id = ?").bind(params.id).run();
  await audit(env, g.user, 'thread.close', params.id, '');
  return json({ok: true});
}

export async function adminMessageDelete(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env, params} = ctx;
  await env.DB.prepare('DELETE FROM messages WHERE id = ?').bind(params.id).run();
  await audit(env, g.user, 'message.delete', params.id, '');
  return json({ok: true});
}

/* ---------- content + audit ---------- */
export async function adminContent(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env, request} = ctx;
  if (request.method === 'GET') {
    const {results} = await env.DB.prepare('SELECT k, v, updated_at FROM site_content ORDER BY k').all();
    return json({content: results || []});
  }
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const k = str(data.key, {min: 2, max: 60});
  const v = typeof data.value === 'string' ? data.value.slice(0, 4000) : null;
  if (!k || v === null) return fail('المفتاح والقيمة مطلوبين', 422);
  await env.DB.prepare('INSERT INTO site_content (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at')
    .bind(k, v, nowISO()).run();
  await audit(env, g.user, 'content.set', k, v.slice(0, 80));
  return json({ok: true});
}

export async function publicContent(ctx) {
  const {env} = ctx;
  const {results} = await env.DB.prepare('SELECT k, v FROM site_content').all();
  const map = {};
  for (const row of results || []) map[row.k] = row.v;
  return json({content: map});
}

export async function adminAudit(ctx) {
  const g = await guard(ctx);
  if (g.error) return g.error;
  const {env} = ctx;
  const {results} = await env.DB.prepare('SELECT a.*, u.handle FROM audit_log a LEFT JOIN users u ON u.id = a.admin_id ORDER BY a.created_at DESC LIMIT 200').all();
  return json({log: results || []});
}
