/* DAWWER API — Egyptian administrative divisions (governorates → cities/markaz → villages) */
import {json, fail, readJSON, str, num, rateLimit} from './util.js';

const CHUNK = 150;

export async function geoImport(ctx) {
  const {env, user, request} = ctx;
  /* bootstrap: while the geo tables are still empty, a one-time import is allowed
     (the dataset is public reference data). After that only admins can change it. */
  let bootstrap = false;
  if (!user || user.role !== 'admin') {
    const done = await env.DB.prepare("SELECT v FROM geo_meta WHERE k = 'geo_complete'").first().catch(() => null);
    if (done && done.v === '1') return fail('ده للإدارة بس', 403);
    const rl = await rateLimit(env, 'geo-import-bootstrap:' + (request.headers.get('cf-connecting-ip') || 'x'), 40, 3600);
    if (!rl.ok) return fail('محاولات كتير — استنى شوية', 429);
    bootstrap = true;
  }
  const {data, error} = await readJSON(request, 900000);
  if (error) return fail(error, 400);
  let govs = 0, cities = 0, areas = 0;

  if (Array.isArray(data.govs) && data.govs.length) {
    const stmts = data.govs.slice(0, 60).map(g => env.DB.prepare('INSERT OR REPLACE INTO geo_gov (id, name_ar, name_en, lat, lng) VALUES (?, ?, ?, ?, ?)')
      .bind(g.i, String(g.n).slice(0, 80), String(g.e || '').slice(0, 80), num(g.lat), num(g.lng)));
    await env.DB.batch(stmts);
    govs = stmts.length;
  }
  if (Array.isArray(data.cities) && data.cities.length) {
    for (let i = 0; i < data.cities.length; i += CHUNK) {
      const stmts = data.cities.slice(i, i + CHUNK).map(c => env.DB.prepare('INSERT OR REPLACE INTO geo_city (id, gov_id, name_ar, name_en, lat, lng) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(c.i, c.g, String(c.n).slice(0, 80), String(c.e || '').slice(0, 80), num(c.lat), num(c.lng)));
      await env.DB.batch(stmts);
      cities += stmts.length;
    }
  }
  if (Array.isArray(data.areas) && data.areas.length) {
    for (let i = 0; i < data.areas.length; i += CHUNK) {
      const stmts = data.areas.slice(i, i + CHUNK).map(a => env.DB.prepare('INSERT OR REPLACE INTO geo_area (id, city_id, gov_id, name_ar, name_en, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(a.i, a.c, a.g, String(a.n).slice(0, 90), String(a.e || '').slice(0, 90), num(a.lat), num(a.lng)));
      await env.DB.batch(stmts);
      areas += stmts.length;
    }
  }
  const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM geo_area').first();
  if ((total?.n || 0) >= 5700) {
    await env.DB.prepare("INSERT INTO geo_meta (k, v) VALUES ('geo_complete', '1') ON CONFLICT(k) DO UPDATE SET v = '1'").run().catch(() => {});
  }
  return json({ok: true, govs, cities, areas, bootstrap, total_areas: total?.n || 0});
}

export async function geoGovs(ctx) {
  const {results} = await ctx.env.DB.prepare('SELECT id, name_ar, name_en FROM geo_gov ORDER BY id').all();
  return json({govs: results || []});
}

export async function geoCities(ctx) {
  const gov = num(ctx.url.searchParams.get('gov'));
  if (!gov) return fail('اختار المحافظة', 422);
  const {results} = await ctx.env.DB.prepare('SELECT id, name_ar, name_en, lat, lng FROM geo_city WHERE gov_id = ? ORDER BY name_ar').bind(gov).all();
  return json({cities: results || []});
}

export async function geoAreas(ctx) {
  const city = num(ctx.url.searchParams.get('city'));
  if (!city) return fail('اختار المدينة', 422);
  const {results} = await ctx.env.DB.prepare('SELECT id, name_ar, name_en, lat, lng FROM geo_area WHERE city_id = ? ORDER BY name_ar LIMIT 400').bind(city).all();
  return json({areas: results || []});
}

/* typeahead across the whole country: villages, cities and governorates */
export async function geoSearch(ctx) {
  const {env, url} = ctx;
  const q = str(url.searchParams.get('q'), {max: 60});
  if (!q || q.length < 2) return json({results: []});
  const like = '%' + q.trim() + '%';
  const rl = await rateLimit(env, 'geo:' + (ctx.user ? ctx.user.id : 'anon'), 240, 300);
  if (!rl.ok) return fail('استنى شوية وجرّب تاني', 429);
  const {results} = await env.DB.prepare(`
    SELECT 'area' AS level, a.id, a.name_ar, a.name_en, a.lat, a.lng, c.name_ar AS city, g.name_ar AS gov
      FROM geo_area a JOIN geo_city c ON c.id = a.city_id JOIN geo_gov g ON g.id = a.gov_id
      WHERE a.name_ar LIKE ?
      ORDER BY length(a.name_ar) LIMIT 14`).bind(like).all();
  return json({results: results || []});
}
