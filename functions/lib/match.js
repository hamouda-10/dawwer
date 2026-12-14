/* server-side matching for DAWWER — same weights as the product spec */
import {normalise} from './util.js';

const STOP = new Set(['في','من','على','عن','مع','ال','انا','هو','هي','كان','كانت','فيه','و','او','لا','مش','الى','إلى','علي','عليا','ده','دي','اللي','بس','كل','حاجه','حاجة','شيء','شئ','عند','عندي','بي','با','the','a','an','of','and','or','in','on','at','to','with','my','is','was','it','that','this']);

export function tokens(text) {
  return normalise(text).split(' ').filter(w => w.length > 1 && !STOP.has(w));
}

function jaccard(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach(w => { if (B.has(w)) inter++; });
  const uni = A.size + B.size - inter;
  return uni ? inter / uni : 0;
}

function textScore(a, b) {
  const ta = tokens(`${a.title} ${a.description} ${a.color || ''}`);
  const tb = tokens(`${b.title} ${b.description} ${b.color || ''}`);
  const j = jaccard(ta, tb);
  const B = new Set(tb);
  let shared = 0;
  ta.forEach(w => { if (B.has(w) && w.length >= 4) shared++; });
  const rare = shared ? Math.min(1, shared / 4) * 0.35 : 0;
  return Math.min(1, j * 1.35 + rare);
}

export function haversine(a, b) {
  if (!a || !b || typeof a.lat !== 'number' || typeof b.lat !== 'number') return null;
  const R = 6371, toRad = d => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function daysBetween(d1, d2) {
  const a = new Date(String(d1).slice(0, 10) + 'T12:00:00Z'), b = new Date(String(d2).slice(0, 10) + 'T12:00:00Z');
  if (isNaN(a) || isNaN(b)) return 30;
  return Math.round((b - a) / 86400000);
}

/* a and b: {category, title, description, color, lat, lng, event_date} */
export function scorePair(a, b) {
  const km = haversine(a, b);
  const days = Math.abs(daysBetween(a.event_date, b.event_date));
  const cat = a.category === b.category ? 1 : (a.category === 'other' || b.category === 'other' ? 0.35 : 0);
  const text = textScore(a, b);
  const dist = km == null ? 0.3 : Math.exp(-km / 6);
  const time = Math.exp(-days / 5);
  const total = cat * 0.32 + text * 0.30 + dist * 0.23 + time * 0.15;
  return {
    score: Math.round(total * 100),
    parts: {cat: Math.round(cat * 100), text: Math.round(text * 100), dist: Math.round(dist * 100), time: Math.round(time * 100)},
    km: km == null ? null : Math.round(km * 10) / 10,
    days
  };
}

export function jitterCoords(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return {lat: null, lng: null};
  const angle = Math.random() * Math.PI * 2;
  const dist = 0.0013 + Math.random() * 0.0016;
  return {
    lat: Math.round((lat + Math.cos(angle) * dist) * 1e5) / 1e5,
    lng: Math.round((lng + Math.sin(angle) * dist) * 1e5) / 1e5
  };
}
