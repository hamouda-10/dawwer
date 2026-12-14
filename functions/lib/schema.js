/* schema bootstrap: idempotent DDL, applied once per worker isolate */
const DDL = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, handle TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', area TEXT,
    notify INTEGER NOT NULL DEFAULT 1, rating_sum INTEGER NOT NULL DEFAULT 0,
    rating_count INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, last_seen_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL, ip TEXT, user_agent TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, category TEXT NOT NULL,
    title TEXT NOT NULL, description TEXT NOT NULL, color TEXT, area TEXT, place_label TEXT,
    lat REAL, lng REAL, approx_lat REAL, approx_lng REAL, event_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', moderation TEXT NOT NULL DEFAULT 'ok',
    code TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, closed_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status, moderation, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_reports_user ON reports(user_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_reports_kind_cat ON reports(kind, category)`,
  `CREATE TABLE IF NOT EXISTS report_questions (
    id TEXT PRIMARY KEY, report_id TEXT NOT NULL, prompt TEXT NOT NULL,
    answer_hash TEXT NOT NULL, salt TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_questions_report ON report_questions(report_id)`,
  `CREATE TABLE IF NOT EXISTS photos (
    id TEXT PRIMARY KEY, report_id TEXT NOT NULL, mime TEXT NOT NULL,
    data TEXT NOT NULL, bytes INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0)`,
  `CREATE INDEX IF NOT EXISTS idx_photos_report ON photos(report_id, position)`,
  `CREATE TABLE IF NOT EXISTS threads (
    id TEXT PRIMARY KEY, report_id TEXT NOT NULL, other_report_id TEXT NOT NULL,
    user_a TEXT NOT NULL, user_b TEXT NOT NULL, score INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'open', handover_code TEXT, handover_by TEXT,
    delivered_at TEXT, read_a TEXT, read_b TEXT, created_at TEXT NOT NULL,
    last_message_at TEXT, UNIQUE(report_id, other_report_id))`,
  `CREATE INDEX IF NOT EXISTS idx_threads_a ON threads(user_a, last_message_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_threads_b ON threads(user_b, last_message_at DESC)`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, user_id TEXT,
    kind TEXT NOT NULL DEFAULT 'text', body TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, type TEXT NOT NULL, title TEXT NOT NULL,
    body TEXT, link TEXT, read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS ratings (
    id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, rater_id TEXT NOT NULL, ratee_id TEXT NOT NULL,
    stars INTEGER NOT NULL, comment TEXT, created_at TEXT NOT NULL, UNIQUE(thread_id, rater_id))`,
  `CREATE TABLE IF NOT EXISTS moderation_log (
    id TEXT PRIMARY KEY, admin_id TEXT, report_id TEXT, action TEXT NOT NULL,
    note TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS geo_gov (id INTEGER PRIMARY KEY, name_ar TEXT NOT NULL, name_en TEXT, lat REAL, lng REAL)`,
  `CREATE TABLE IF NOT EXISTS geo_city (id INTEGER PRIMARY KEY, gov_id INTEGER NOT NULL, name_ar TEXT NOT NULL, name_en TEXT, lat REAL, lng REAL)`,
  `CREATE INDEX IF NOT EXISTS idx_geo_city_gov ON geo_city(gov_id)`,
  `CREATE TABLE IF NOT EXISTS geo_area (id INTEGER PRIMARY KEY, city_id INTEGER NOT NULL, gov_id INTEGER NOT NULL, name_ar TEXT NOT NULL, name_en TEXT, lat REAL, lng REAL)`,
  `CREATE INDEX IF NOT EXISTS idx_geo_area_city ON geo_area(city_id)`,
  `CREATE TABLE IF NOT EXISTS geo_meta (k TEXT PRIMARY KEY, v TEXT)`,
  `ALTER TABLE reports ADD COLUMN gov TEXT`,
  `ALTER TABLE reports ADD COLUMN city TEXT`,
  `ALTER TABLE reports ADD COLUMN village TEXT`,
  `ALTER TABLE users ADD COLUMN email TEXT`,
  `ALTER TABLE users ADD COLUMN google_sub TEXT`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google ON users(google_sub)`,
  `ALTER TABLE users ADD COLUMN gov TEXT`,
  `ALTER TABLE users ADD COLUMN city TEXT`,
  `ALTER TABLE users ADD COLUMN village TEXT`,
  `ALTER TABLE threads ADD COLUMN verified INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE messages ADD COLUMN photo_id TEXT`,
  `CREATE TABLE IF NOT EXISTS chat_photos (id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, user_id TEXT NOT NULL, mime TEXT NOT NULL, bytes INTEGER NOT NULL, data TEXT NOT NULL, proof INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_chat_photos_thread ON chat_photos(thread_id)`,
  `ALTER TABLE users ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE users ADD COLUMN face_descriptor TEXT`,
  `ALTER TABLE users ADD COLUMN face_consent_at TEXT`,
  `ALTER TABLE users ADD COLUMN face_verified_at TEXT`,
  `ALTER TABLE users ADD COLUMN avatar_at TEXT`,
  `CREATE TABLE IF NOT EXISTS avatars (user_id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes INTEGER NOT NULL, data TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS site_content (k TEXT PRIMARY KEY, v TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, admin_id TEXT, action TEXT NOT NULL, target TEXT, detail TEXT, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS admin_users (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, salt TEXT NOT NULL, iterations INTEGER NOT NULL DEFAULT 25000, disabled INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, admin_id TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL, ip TEXT)`,
  `CREATE TABLE IF NOT EXISTS admin_audit (id TEXT PRIMARY KEY, action TEXT NOT NULL, detail TEXT, ip TEXT, created_at TEXT NOT NULL)`
];

let ready = null;

export function ensureSchema(env) {
  if (ready) return ready;
  ready = (async () => {
    for (const statement of DDL) {
      try { await env.DB.prepare(statement).run(); } catch (e) { console.error('ddl_failed', e.message); }
    }
    return true;
  })().catch(err => { ready = null; throw err; });
  return ready;
}
