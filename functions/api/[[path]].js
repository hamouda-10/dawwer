/* DAWWER API router — Cloudflare Pages Functions */
import * as auth from '../lib/handlers_auth.js';
import * as social from '../lib/handlers_social.js';
import * as geo from '../lib/handlers_geo.js';
import * as admin from '../lib/handlers_admin.js';
import * as adminauth from '../lib/handlers_adminauth.js';
import {currentUser, fail, sameOrigin} from '../lib/util.js';
import {ensureSchema} from '../lib/schema.js';

const ROUTES = [
  ['POST', ['auth', 'register'], auth.register, false],
  ['POST', ['auth', 'login'], auth.login, false],
  ['POST', ['auth', 'logout'], auth.logout, false],
  ['GET', ['auth', 'me'], auth.me, false],
  ['PATCH', ['auth', 'me'], auth.patchMe, true],
  ['GET', ['me', 'face'], auth.faceStatus, true],
  ['POST', ['me', 'face'], auth.saveFace, true],
  ['DELETE', ['me', 'face'], auth.deleteFace, true],
  ['POST', ['me', 'face', 'check'], auth.checkFace, true],
  ['POST', ['me', 'avatar'], auth.postAvatar, true],
  ['DELETE', ['me', 'avatar'], auth.deleteAvatar, true],
  ['GET', ['avatars', ':id'], auth.getAvatar, true],
  ['GET', ['auth', 'google'], auth.googleStart, false],
  ['GET', ['auth', 'google', 'callback'], auth.googleCallback, false],

  ['GET', ['stats'], auth.stats, false],
  ['GET', ['reports'], auth.listReports, false],
  ['POST', ['reports'], auth.createReport, true],
  ['GET', ['reports', ':id'], auth.getReport, false],
  ['PATCH', ['reports', ':id'], auth.patchReport, true],
  ['DELETE', ['reports', ':id'], auth.deleteReport, true],
  ['GET', ['reports', ':id', 'matches'], auth.reportMatches, true],
  ['POST', ['reports', ':id', 'claim'], social.claimReport, true],
  ['POST', ['reports', ':id', 'thread'], social.openThread, true],
  ['POST', ['reports', ':id', 'questions'], auth.addQuestions, true],
  ['GET', ['photos', ':id'], auth.getPhoto, false],
  ['GET', ['me', 'reports'], auth.myReports, true],
  ['GET', ['matches'], auth.myMatches, true],

  ['GET', ['threads'], social.listThreads, true],
  ['GET', ['threads', ':id'], social.getThread, true],
  ['POST', ['threads', ':id', 'messages'], social.postMessage, true],
  ['POST', ['threads', ':id', 'photo'], social.postChatPhoto, true],
  ['GET', ['threads', ':id', 'photo', ':photoId'], social.getChatPhoto, true],
  ['POST', ['threads', ':id', 'photo', ':photoId', 'proof'], social.markProof, true],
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

  ['GET', ['admin', 'session'], adminauth.sessionInfo, false],
  ['POST', ['admin', 'setup'], adminauth.setup, false],
  ['POST', ['admin', 'login'], adminauth.login, false],
  ['POST', ['admin', 'logout'], adminauth.logout, false],
  ['POST', ['admin', 'password'], adminauth.changePassword, false],
  ['GET', ['admin', 'overview'], social.adminOverview, true],
  ['GET', ['admin', 'reports'], admin.adminReports, true],
  ['POST', ['admin', 'reports', ':id'], admin.adminReportPatch, true],
  ['DELETE', ['admin', 'reports', ':id'], admin.adminReportDelete, true],
  ['GET', ['admin', 'users'], admin.adminUsers, true],
  ['POST', ['admin', 'users', ':id'], admin.adminUserPatch, true],
  ['DELETE', ['admin', 'users', ':id'], admin.adminUserDelete, true],
  ['GET', ['admin', 'threads'], admin.adminThreads, true],
  ['POST', ['admin', 'threads', ':id', 'close'], admin.adminThreadClose, true],
  ['DELETE', ['admin', 'messages', ':id'], admin.adminMessageDelete, true],
  ['GET', ['admin', 'content'], admin.adminContent, true],
  ['POST', ['admin', 'content'], admin.adminContent, true],
  ['GET', ['admin', 'audit'], admin.adminAudit, true],
  ['GET', ['content'], admin.publicContent, false]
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
      try {
        await env.DB.prepare("INSERT INTO audit_log (id, admin_id, action, target, detail, created_at) VALUES (?, NULL, 'api_error', ?, ?, ?)")
          .bind('err' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), pattern.join('/'), String(e && e.message ? e.message : e).slice(0, 400), new Date().toISOString()).run();
      } catch (e2) {}
      return fail('server error', 500);
    }
  }
  return fail('not found', 404);
}
