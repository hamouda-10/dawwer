/* DAWWER API — claims, threads, handover, ratings, notifications, admin */
import {
  json, fail, nowISO, uid, readJSON, str, oneOf, num, clientIP, rateLimit,
  currentUser, publicUser, verifyAnswer, notify, sameOrigin
} from './util.js';
import {scorePair} from './match.js';
import {publicReport} from './handlers_auth.js';

async function reportRow(env, id) {
  return env.DB.prepare(`SELECT r.*, (SELECT p.id FROM photos p WHERE p.report_id = r.id ORDER BY p.position LIMIT 1) AS photo_id FROM reports r WHERE r.id = ?`).bind(id).first();
}

/* ---------------- open a chat without answering questions ---------------- */
export async function openThread(ctx) {
  const {env, params, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const rl = await rateLimit(env, 'open:' + user.id, 60, 3600);
  if (!rl.ok) return fail('محاولات كتير، استنى شوية', 429);

  let data = {};
  try { const parsed = await readJSON(request); data = parsed.data || {}; } catch (e) {}
  const myReportId = str(data.my_report_id, {max: 40});

  const target = await reportRow(env, params.id);
  if (!target) return fail('البلاغ مش موجود', 404);
  if (target.user_id === user.id) return fail('ده بلاغك إنت — تقدر تديره من صفحة بلاغك', 400);
  if (target.status === 'closed') return fail('البلاغ ده اتقفل خلاص', 409);

  let mine = null;
  if (myReportId) {
    mine = await env.DB.prepare('SELECT * FROM reports WHERE id = ? AND user_id = ?').bind(myReportId, user.id).first();
  }
  if (!mine) {
    const {results} = await env.DB.prepare("SELECT * FROM reports WHERE user_id = ? AND kind != ? AND status != 'closed' ORDER BY created_at DESC LIMIT 50").bind(user.id, target.kind).all();
    let best = null;
    for (const row of results || []) {
      const m = scorePair(row, target);
      if (!best || m.score > best.score) best = {row, score: m.score};
    }
    mine = best ? best.row : null;
  }
  /* دوسة واحدة: أي حد داخل يقدر يفتح محادثة على البلاغ — مفيش تحقق ولا خطوة زيادة */
  const existing = await env.DB.prepare('SELECT * FROM threads WHERE (report_id = ? OR other_report_id = ?) AND (user_a = ? OR user_b = ?) LIMIT 1')
    .bind(target.id, target.id, user.id, user.id).first();
  if (existing) return json({thread_id: existing.id, existing: true, verified: !!existing.verified});

  const score = mine ? scorePair(mine, target).score : 0;
  const id = uid('thr');
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO threads (id, report_id, other_report_id, user_a, user_b, score, status, created_at, last_message_at, read_a, read_b, verified)
      VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, 0)`)
      .bind(id, target.id, mine ? mine.id : ('none:' + user.id), user.id, target.user_id, score, nowISO(), nowISO(), nowISO(), nowISO()),
  ]);
  await notify(env, target.user_id, {type: 'chat', title: 'حد عايز يكلمك على بلاغك', body: target.title, link: '#/thread/' + id});
  return json({thread_id: id, created: true, verified: false});
}

/* ---------------- claim / verify ownership ---------------- */
export async function claimReport(ctx) {
  const {env, params, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const rl = await rateLimit(env, 'claim:' + user.id, 30, 3600);
  if (!rl.ok) return fail('محاولات كتير — استنى شوية', 429);

  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const answers = Array.isArray(data.answers) ? data.answers.map(a => str(a, {max: 200}) || '') : [];
  const myReportId = str(data.my_report_id, {max: 40});

  const target = await reportRow(env, params.id);
  if (!target) return fail('البلاغ مش موجود', 404);
  if (target.user_id === user.id) return fail('ده بلاغك إنت — مش محتاج تثبت ملكيته', 400);
  if (target.status !== 'open') return fail('البلاغ ده اتقفل أو التسليم بدأ خلاص', 409);

  const {results: qs} = await env.DB.prepare('SELECT prompt, answer_hash, salt, position FROM report_questions WHERE report_id = ? ORDER BY position').bind(target.id).all();
  const questions = qs || [];
  for (let i = 0; i < questions.length; i++) {
    const ok = await verifyAnswer(answers[i] || '', questions[i].salt, questions[i].answer_hash);
    if (!ok) return fail('الإجابات مش مطابقة', 403);
  }

  let mine = null;
  if (myReportId) {
    mine = await env.DB.prepare('SELECT * FROM reports WHERE id = ? AND user_id = ?').bind(myReportId, user.id).first();
  } else {
    const {results} = await env.DB.prepare("SELECT * FROM reports WHERE user_id = ? AND kind != ? AND status != 'closed' ORDER BY created_at DESC LIMIT 50").bind(user.id, target.kind).all();
    let best = null;
    for (const row of results || []) {
      const m = scorePair(row, target);
      if (!best || m.score > best.score) best = {row, score: m.score};
    }
    mine = best ? best.row : null;
  }
  if (!mine) return fail('لازم تعمل بلاغ عن حاجتك الأول', 422);

  const existing = await env.DB.prepare('SELECT * FROM threads WHERE (report_id = ? AND other_report_id = ?) OR (report_id = ? AND other_report_id = ?)')
    .bind(mine.id, target.id, target.id, mine.id).first();
  if (existing) {
    await env.DB.prepare('UPDATE threads SET verified = 1 WHERE id = ?').bind(existing.id).run();
    return json({thread_id: existing.id, existing: true, verified: true});
  }

  const score = mine ? scorePair(mine, target).score : 0;
  const id = uid('thr');
  const a = mine.user_id, b = target.user_id;
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO threads (id, report_id, other_report_id, user_a, user_b, score, status, created_at, last_message_at, read_a, read_b, verified)
      VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, 1)`)
      .bind(id, mine.id, target.id, a, b, score, nowISO(), nowISO(), nowISO(), nowISO()),
    env.DB.prepare('INSERT INTO messages (id, thread_id, user_id, kind, body, created_at) VALUES (?, ?, NULL, ?, ?, ?)')
      .bind(uid('msg'), id, 'system', 'Ownership verified — a private chat is open.', nowISO())
  ]);
  await notify(env, b, {type: 'claim', title: 'حد أثبت ملكية غرضك', body: mine.title, link: '#/thread/' + id});
  return json({thread_id: id, score}, 201);
}

/* ---------------- threads ---------------- */
export async function listThreads(ctx) {
  const {env, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {results} = await env.DB.prepare(`
    SELECT t.*, 
      (SELECT body FROM messages m WHERE m.thread_id = t.id ORDER BY m.created_at DESC LIMIT 1) AS last_body,
      (SELECT created_at FROM messages m WHERE m.thread_id = t.id ORDER BY m.created_at DESC LIMIT 1) AS last_at,
      (SELECT COUNT(*) FROM messages m WHERE m.thread_id = t.id AND m.kind = 'text' AND m.user_id != ? AND m.created_at > COALESCE(CASE WHEN t.user_a = ? THEN t.read_a ELSE t.read_b END, '1970-01-01')) AS unread,
      r.title AS other_title, r.category AS other_category, r.kind AS other_kind, r.area AS other_area,
      (SELECT p.id FROM photos p WHERE p.report_id = r.id ORDER BY p.position LIMIT 1) AS other_photo,
      u.display_name AS other_name, u.handle AS other_handle
    FROM threads t
    LEFT JOIN reports r ON r.id = CASE WHEN t.user_a = ? THEN t.other_report_id ELSE t.report_id END
    JOIN users u ON u.id = CASE WHEN t.user_a = ? THEN t.user_b ELSE t.user_a END
    WHERE t.user_a = ? OR t.user_b = ?
    ORDER BY COALESCE(last_at, t.created_at) DESC LIMIT 50`)
    .bind(user.id, user.id, user.id, user.id, user.id, user.id).all();
  return json({threads: (results || []).map(t => ({
    id: t.id, status: t.status, score: t.score, other: {name: t.other_name, handle: t.other_handle},
    report: {title: t.other_title, category: t.other_category, kind: t.other_kind, area: t.other_area, photo: t.other_photo ? '/api/photos/' + t.other_photo : null},
    last_message: t.last_body, last_at: t.last_at || t.created_at, unread: t.unread || 0
  }))});
}

async function loadThread(env, id, user) {
  const t = await env.DB.prepare('SELECT * FROM threads WHERE id = ?').bind(id).first();
  if (!t) return {error: fail('المحادثة مش موجودة', 404)};
  if (t.user_a !== user.id && t.user_b !== user.id) return {error: fail('المحادثة دي مش بتاعتك', 403)};
  return {thread: t};
}

export async function getThread(ctx) {
  const {env, params, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {thread, error} = await loadThread(env, params.id, user);
  if (error) return error;

  const {results: msgs} = await env.DB.prepare('SELECT id, user_id, kind, body, created_at, photo_id FROM messages WHERE thread_id = ? ORDER BY created_at LIMIT 400').bind(thread.id).all();
  const otherId = thread.user_a === user.id ? thread.user_b : thread.user_a;
  const other = await env.DB.prepare('SELECT id, handle, display_name, rating_sum, rating_count, created_at, avatar_at FROM users WHERE id = ?').bind(otherId).first();
  const otherReportId = thread.user_a === user.id ? thread.other_report_id : thread.report_id;
  const myReportId = thread.user_a === user.id ? thread.report_id : thread.other_report_id;
  const otherReport = await reportRow(env, otherReportId);
  const myReport = await reportRow(env, myReportId);

  await env.DB.prepare(`UPDATE threads SET ${thread.user_a === user.id ? 'read_a' : 'read_b'} = ? WHERE id = ?`).bind(nowISO(), thread.id).run();

  const {results: ratings} = await env.DB.prepare('SELECT rater_id, ratee_id, stars, comment, created_at FROM ratings WHERE thread_id = ?').bind(thread.id).all();
  return json({
    thread: {
      id: thread.id, status: thread.status, score: thread.score, created_at: thread.created_at,
      handover_code: thread.handover_code, delivered_at: thread.delivered_at, verified: !!thread.verified,
      i_am_a: thread.user_a === user.id
    },
    other: publicUser(other),
    other_report: otherReport ? publicReport(otherReport) : null,
    my_report: myReport ? publicReport(myReport) : null,
    messages: msgs || [],
    ratings: ratings || []
  });
}

/* ---------------- photos inside a chat (private to the two sides) ---------------- */
const MAX_PHOTO_BYTES = 320 * 1024;

export async function postChatPhoto(ctx) {
  const {env, params, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {thread, error} = await loadThread(env, params.id, user);
  if (error) return error;
  if (thread.status === 'delivered') return fail('المحادثة دي اتقفلت', 409);
  const rl = await rateLimit(env, 'photo:' + user.id, 30, 900);
  if (!rl.ok) return fail('صور كتير في وقت قصير، استنى شوية', 429);

  const {data, error: jerr} = await readJSON(request);
  if (jerr) return fail(jerr, 400);
  const raw = typeof data.dataUrl === 'string' ? data.dataUrl : '';
  const m = raw.match(/^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return fail('الملف لازم يكون صورة (JPG/PNG/WebP)', 422);
  const mime = m[1] === 'image/jpg' ? 'image/jpeg' : m[1];
  const b64 = m[3];
  const bytes = Math.floor(b64.length * 3 / 4);
  if (bytes > MAX_PHOTO_BYTES) return fail('الصورة كبيرة — أقصى حجم 320 كيلوبايت، صغّرها وجرّب تاني', 413);

  const pid = uid('cph');
  const mid = uid('msg');
  const at = nowISO();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO chat_photos (id, thread_id, user_id, mime, bytes, data, proof, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)')
      .bind(pid, thread.id, user.id, mime, bytes, b64, at),
    env.DB.prepare("INSERT INTO messages (id, thread_id, user_id, kind, body, created_at, photo_id) VALUES (?, ?, ?, 'photo', ?, ?, ?)")
      .bind(mid, thread.id, user.id, '[صورة]', at, pid),
    env.DB.prepare('UPDATE threads SET last_message_at = ?, read_' + (thread.user_a === user.id ? 'a' : 'b') + ' = ? WHERE id = ?').bind(at, at, thread.id)
  ]);
  const other = thread.user_a === user.id ? thread.user_b : thread.user_a;
  await notify(env, other, {type: 'message', title: 'صورة جديدة في المحادثة', body: 'بعتلك صورة', link: '#/thread/' + thread.id});
  return json({message: {id: mid, user_id: user.id, kind: 'photo', body: '[صورة]', photo_id: pid, created_at: at}}, 201);
}

export async function getChatPhoto(ctx) {
  const {env, params, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {thread, error} = await loadThread(env, params.id, user);
  if (error) return error;
  const row = await env.DB.prepare('SELECT * FROM chat_photos WHERE id = ? AND thread_id = ?').bind(params.photoId, thread.id).first();
  if (!row) return fail('الصورة مش موجودة', 404);
  const bin = Uint8Array.from(atob(row.data), c => c.charCodeAt(0));
  return new Response(bin, {headers: {'content-type': row.mime, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff'}});
}

export async function markProof(ctx) {
  const {env, params, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {thread, error} = await loadThread(env, params.id, user);
  if (error) return error;
  const row = await env.DB.prepare('SELECT * FROM chat_photos WHERE id = ? AND thread_id = ?').bind(params.photoId, thread.id).first();
  if (!row) return fail('الصورة مش موجودة', 404);
  if (row.user_id === user.id) return fail('متقدرش تعلّم على صورتك إنها دليل — دي بتتعلّم من الطرف التاني', 422);
  await env.DB.prepare('UPDATE chat_photos SET proof = 1 WHERE id = ?').bind(row.id).run();
  await env.DB.prepare("INSERT INTO messages (id, thread_id, user_id, kind, body, created_at) VALUES (?, ?, ?, 'system', ?, ?)")
    .bind(uid('msg'), thread.id, user.id, 'تم تعليم صورة كدليل على الملكية', nowISO()).run();
  return json({ok: true});
}

export async function postMessage(ctx) {
  const {env, params, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {thread, error} = await loadThread(env, params.id, user);
  if (error) return error;
  if (thread.status === 'delivered') return fail('المحادثة دي اتقفلت', 409);
  const rl = await rateLimit(env, 'msg:' + user.id, 90, 900);
  if (!rl.ok) return fail('استنى شوية وجرّب تاني', 429);
  const {data, error: jerr} = await readJSON(request);
  if (jerr) return fail(jerr, 400);
  const body = str(data.body, {min: 1, max: 1000});
  if (!body) return fail('الرسالة فاضية أو طويلة أوي (الحد 1000 حرف)', 422);

  const id = uid('msg');
  const at = nowISO();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO messages (id, thread_id, user_id, kind, body, created_at) VALUES (?, ?, ?, 'text', ?, ?)").bind(id, thread.id, user.id, body, at),
    env.DB.prepare('UPDATE threads SET last_message_at = ?, read_' + (thread.user_a === user.id ? 'a' : 'b') + ' = ? WHERE id = ?').bind(at, at, thread.id)
  ]);
  const other = thread.user_a === user.id ? thread.user_b : thread.user_a;
  await notify(env, other, {type: 'message', title: 'رسالة جديدة', body: body.slice(0, 90), link: '#/thread/' + thread.id});
  return json({message: {id, user_id: user.id, kind: 'text', body, created_at: at}}, 201);
}

export async function startHandover(ctx) {
  const {env, params, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {thread, error} = await loadThread(env, params.id, user);
  if (error) return error;
  if (thread.status === 'delivered') return fail('التسليم تم خلاص', 409);
  let code = thread.handover_code;
  if (!code) {
    code = 'DWR-' + String(Math.floor(1000 + Math.random() * 9000));
    await env.DB.prepare("UPDATE threads SET handover_code = ?, status = 'handover' WHERE id = ?").bind(code, thread.id).run();
  }
  return json({code, thread_id: thread.id});
}

export async function confirmHandover(ctx) {
  const {env, params, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {thread, error} = await loadThread(env, params.id, user);
  if (error) return error;
  if (thread.status === 'delivered') return json({ok: true, already: true});
  const {data, error: jerr} = await readJSON(request);
  if (jerr) return fail(jerr, 400);
  const code = str(data.code, {max: 20});
  if (!code || !thread.handover_code) return fail('لسه مفيش كود تسليم', 422);
  if (code.trim().toUpperCase() !== thread.handover_code.toUpperCase()) return fail('كود التسليم غلط', 403);

  /* face check at handover: whoever is confirming must match their enrolled face */
  const me = await env.DB.prepare('SELECT face_descriptor FROM users WHERE id = ?').bind(user.id).first();
  if (me && me.face_descriptor) {
    const desc = Array.isArray(data.descriptor) ? data.descriptor : null;
    if (!desc || desc.length !== 128) return fail('لازم تأكد وشك قبل تأكيد التسليم — افتح صفحة التحقق وجرّب تاني', 428);
    const stored = JSON.parse(me.face_descriptor);
    let sum = 0;
    for (let i = 0; i < 128; i++) { const d = (stored[i] || 0) - (Number(desc[i]) || 0); sum += d * d; }
    const distance = Math.sqrt(sum);
    if (distance >= 0.6) return fail('الوش مش مطابق للمسجل — جرّب تاني', 403);
  }

  const at = nowISO();
  await env.DB.batch([
    env.DB.prepare("UPDATE threads SET status = 'delivered', delivered_at = ?, handover_by = ?, last_message_at = ? WHERE id = ?").bind(at, user.id, at, thread.id),
    env.DB.prepare("UPDATE reports SET status = 'closed', closed_at = ? WHERE id IN (?, ?)").bind(at, thread.report_id, thread.other_report_id),
    env.DB.prepare("INSERT INTO messages (id, thread_id, user_id, kind, body, created_at) VALUES (?, ?, NULL, 'system', ?, ?)")
      .bind(uid('msg'), thread.id, 'تم تأكيد التسليم واتقفل البلاغين.', at)
  ]);
  const other = thread.user_a === user.id ? thread.user_b : thread.user_a;
  await notify(env, other, {type: 'handover', title: 'تم تأكيد التسليم', body: 'البلاغ اتقفل بعد التسليم', link: '#/thread/' + thread.id});
  return json({ok: true});
}

export async function rateThread(ctx) {
  const {env, params, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {thread, error} = await loadThread(env, params.id, user);
  if (error) return error;
  if (thread.status !== 'delivered') return fail('التقييم بعد التسليم بس', 409);
  const {data, error: jerr} = await readJSON(request);
  if (jerr) return fail(jerr, 400);
  const stars = num(data.stars, {min: 1, max: 5});
  if (!stars) return fail('التقييم من 1 لـ5 نجوم', 422);
  const comment = str(data.comment, {max: 300});
  const ratee = thread.user_a === user.id ? thread.user_b : thread.user_a;

  const existing = await env.DB.prepare('SELECT id FROM ratings WHERE thread_id = ? AND rater_id = ?').bind(thread.id, user.id).first();
  if (existing) return fail('إنت قيّمت التسليم ده قبل كده', 409);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO ratings (id, thread_id, rater_id, ratee_id, stars, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(uid('rat'), thread.id, user.id, ratee, Math.round(stars), comment, nowISO()),
    env.DB.prepare('UPDATE users SET rating_sum = rating_sum + ?, rating_count = rating_count + 1 WHERE id = ?').bind(Math.round(stars), ratee)
  ]);
  return json({ok: true});
}

/* ---------------- notifications ---------------- */
export async function listNotifications(ctx) {
  const {env, user} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {results} = await env.DB.prepare('SELECT id, type, title, body, link, read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 40').bind(user.id).all();
  return json({notifications: results || []});
}

export async function readNotifications(ctx) {
  const {env, user, request} = ctx;
  if (!user) return fail('لازم تدخل الأول', 401);
  const {data} = await readJSON(request);
  const ids = Array.isArray(data?.ids) ? data.ids.filter(i => typeof i === 'string').slice(0, 50) : null;
  if (ids && ids.length) {
    const placeholders = ids.map(() => '?').join(',');
    await env.DB.prepare(`UPDATE notifications SET read = 1 WHERE user_id = ? AND id IN (${placeholders})`).bind(user.id, ...ids).run();
  } else {
    await env.DB.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').bind(user.id).run();
  }
  return json({ok: true});
}

/* ---------------- admin ---------------- */
export async function adminOverview(ctx) {
  const {env, user} = ctx;
  if (!user || user.role !== 'admin') return fail('ده للإدارة بس', 403);
  const [users, reports, open, closed, delivered, hidden] = await Promise.all([
    env.DB.prepare('SELECT COUNT(*) AS n FROM users').first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM reports').first(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'").first(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE status = 'closed'").first(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM threads WHERE status = 'delivered'").first(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE moderation = 'hidden'").first()
  ]);
  const {results: recent} = await env.DB.prepare(`
    SELECT r.id, r.title, r.kind, r.category, r.area, r.status, r.moderation, r.created_at,
           u.handle, u.display_name,
           (SELECT COUNT(*) FROM report_questions q WHERE q.report_id = r.id) AS questions,
           (SELECT COUNT(*) FROM photos p WHERE p.report_id = r.id) AS photos
    FROM reports r JOIN users u ON u.id = r.user_id
    ORDER BY r.created_at DESC LIMIT 40`).all();
  return json({
    stats: {users: users?.n || 0, reports: reports?.n || 0, open: open?.n || 0, closed: closed?.n || 0, delivered: delivered?.n || 0, hidden: hidden?.n || 0},
    recent: recent || []
  });
}

export async function adminModerate(ctx) {
  const {env, params, user, request} = ctx;
  if (!user || user.role !== 'admin') return fail('ده للإدارة بس', 403);
  const {data, error} = await readJSON(request);
  if (error) return fail(error, 400);
  const action = oneOf(data.action, ['hide', 'restore']);
  if (!action) return fail('الإجراء لازم يكون إخفاء أو رجوع', 422);
  const note = str(data.note, {max: 200});
  const row = await env.DB.prepare('SELECT id FROM reports WHERE id = ?').bind(params.id).first();
  if (!row) return fail('البلاغ مش موجود', 404);
  await env.DB.batch([
    env.DB.prepare('UPDATE reports SET moderation = ? WHERE id = ?').bind(action === 'hide' ? 'hidden' : 'ok', row.id),
    env.DB.prepare('INSERT INTO moderation_log (id, admin_id, report_id, action, note, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(uid('mod'), user.id, row.id, action, note, nowISO())
  ]);
  return json({ok: true});
}

export async function adminUsers(ctx) {
  const {env, user} = ctx;
  if (!user || user.role !== 'admin') return fail('ده للإدارة بس', 403);
  const {results} = await env.DB.prepare(`
    SELECT u.id, u.handle, u.display_name, u.role, u.area, u.created_at, u.rating_sum, u.rating_count,
           (SELECT COUNT(*) FROM reports r WHERE r.user_id = u.id) AS reports
    FROM users u ORDER BY u.created_at DESC LIMIT 100`).all();
  return json({users: (results || []).map(r => ({...publicUser(r), reports: r.reports}))});
}
