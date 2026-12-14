/* DAWWER API router — Cloudflare Pages Functions */
import * as auth from '../lib/handlers_auth.js';
import * as social from '../lib/handlers_social.js';
import * as geo from '../lib/handlers_geo.js';
import {currentUser, fail, sameOrigin} from '../lib/util.js';
import {ensureSchema} from '../lib/schema.js';

const ROUTES = [
  ['POST', ['auth', 'register'], auth.register, false],
  ['POST', ['auth', 'login'], auth.login, false],
  ['POST', ['auth', 'logout'], auth.logout, false],
  ['GET', ['auth', 'me'], auth.me, false],

  ['GET', ['stats'], auth.stats, false],
  ['GET', ['reports'], auth.listReports, false],
  ['POST', ['reports'], auth.createReport, true],
  ['GET', ['reports', ':id'], auth.getReport, false],
  ['PATCH', ['reports', ':id'], auth.patchReport, true],
  ['DELETE', ['reports', ':id'], auth.deleteReport, true],
  ['GET', ['reports', ':id', 'matches'], auth.reportMatches, true],
  ['POST', ['reports', ':id', 'claim'], social.claimReport, true],
  ['GET', ['photos', ':id'], auth.getPhoto, false],
  ['GET', ['me', 'reports'], auth.myReports, true],
  ['GET', ['matches'], auth.myMatches, true],

  ['GET', ['threads'], social.listThreads, true],
  ['GET', ['threads', ':id'], social.getThread, true],
  ['POST', ['threads', ':id', 'messages'], social.postMessage, true],
  ['POST', ['threads', ':id', 'handover'], social.startHandover, true],
  ['POST', ['threads', ':id', 'handover', 'confirm'], social.confirmHandover, true],
  ['POST', ['threads', ':id', 'rating'], social.rateThread, true],

  ['GET', ['geo', 'govs'], geo.geoGovs, false],
  ['GET', ['geo', 'cities'], geo.geoCities, false],
  ['GET', ['geo', 'areas'], geo.geoAreas, false],
  ['GET', ['geo', 'search'], geo.geoSearch, false],
  ['POST', ['admin', 'geo-import'], geo.geoImport, false],

  ['GET', ['notifications'], social.listNotifications, true],
  ['POST', ['notifications', 'read'], social.readNotifications, true],

  ['GET', ['admin', 'overview'], social.adminOverview, true],
  ['GET', ['admin', 'users'], social.adminUsers, true],
  ['POST', ['admin', 'reports', ':id'], social.adminModerate, true]
];

function matchPath(pattern, parts) {
  if (pattern.length !== parts.length) return null;
  const params = {};
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i].startsWith(':')) params[pattern[i].slice(1)] = decodeURIComponent(parts[i]);
    else if (pattern[i] !== parts[i]) return null;
  }
  return params;
}

export async function onRequest(context) {
  const {request, env} = context;
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);

  if (method === 'OPTIONS') {
    return new Response(null, {status: 204, headers: {'allow': 'GET,POST,PATCH,DELETE,OPTIONS'}});
  }
  if (!env.DB) {
    return fail('database binding is missing', 500);
  }
  try {
    await ensureSchema(env);
  } catch (e) {
    console.error('schema_bootstrap_failed', String(e));
    return fail('database is not ready', 503);
  }
  if (method !== 'GET' && !sameOrigin(request)) {
    return fail('cross-origin request blocked', 403);
  }

  for (const [routeMethod, pattern, handler, needsAuth] of ROUTES) {
    if (routeMethod !== method) continue;
    const params = matchPath(pattern, parts);
    if (!params) continue;
    const user = await currentUser(env, request);
    if (needsAuth && !user) return fail('sign in first', 401);
    try {
      return await handler({request, env, url, params, user});
    } catch (e) {
      console.error('api_error', pattern.join('/'), e && e.stack ? e.stack : String(e));
      return fail('server error', 500);
    }
  }
  return fail('not found', 404);
}
