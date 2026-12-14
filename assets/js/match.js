/* ============ matching engine (heuristic, explainable) ============ */
const Match = (() => {
  const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  const STOP = new Set(['في','من','على','عن','مع','ال','انا','هو','هي','كان','كانت','فيه','و','او','لا','مش','الى','إلى','علي','عليا','ده','دي','اللي','بس','كل','حاجه','حاجة','شيء','شئ','عند','عندي','بي','با','the','a','an','of','and','or','in','on','at','to','with','my','is','was','it','that','this']);

  function norm(s){
    return (s || '')
      .toString()
      .replace(DIACRITICS, '')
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

  function tokens(s){
    return norm(s).split(' ').filter(w => w.length > 1 && !STOP.has(w));
  }

  function jaccard(a, b){
    const A = new Set(a), B = new Set(b);
    if(!A.size || !B.size) return 0;
    let inter = 0;
    A.forEach(w => { if(B.has(w)) inter++; });
    const uni = A.size + B.size - inter;
    return uni ? inter / uni : 0;
  }

  function textScore(a, b){
    const ta = tokens(`${a.title} ${a.description} ${a.color||''}`);
    const tb = tokens(`${b.title} ${b.description} ${b.color||''}`);
    const j = jaccard(ta, tb);
    // bonus: a distinguishing word appearing in both (e.g. a brand or colour)
    let rare = 0, shared = 0;
    const B = new Set(tb);
    ta.forEach(w => { if(B.has(w) && w.length >= 4){ shared++; } });
    rare = shared ? Math.min(1, shared / 4) * 0.35 : 0;
    return Math.min(1, j * 1.35 + rare);
  }

  function haversine(a, b){
    if(!a || !b || typeof a.lat !== 'number' || typeof b.lat !== 'number') return null;
    const R = 6371, toRad = d => d * Math.PI / 180;
    const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
    const h = Math.sin(dLat/2)**2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng/2)**2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  const distScore = km => km == null ? 0.3 : Math.exp(-km / 6);
  const timeScore = days => Math.exp(-Math.abs(days) / 5);

  function daysBetween(d1, d2){
    const a = new Date(d1 + 'T12:00:00'), b = new Date(d2 + 'T12:00:00');
    return Math.round((b - a) / 86400000);
  }

  function score(a, b){
    const km = haversine(a, b);
    const days = daysBetween(a.date, b.date);
    const cat = a.category === b.category ? 1 : (a.category === 'other' || b.category === 'other' ? 0.35 : 0);
    const text = textScore(a, b);
    const dist = distScore(km);
    const time = timeScore(days);
    const total = cat * 0.32 + text * 0.30 + dist * 0.23 + time * 0.15;
    return {
      score: Math.round(total * 100),
      parts: {
        cat: Math.round(cat * 100),
        text: Math.round(text * 100),
        dist: Math.round(dist * 100),
        time: Math.round(time * 100)
      },
      km: km == null ? null : Math.round(km * 10) / 10,
      days: Math.abs(days)
    };
  }

  function reasons(m, a, b){
    const out = [];
    if(m.parts.cat >= 90) out.push(LANG === 'ar' ? `نفس التصنيف: ${catName(a.category)}` : `Same category: ${catName(a.category)}`);
    if(m.km != null){
      const kmTxt = m.km < 1 ? (LANG === 'ar' ? 'أقل من كيلومتر' : 'under 1 km') : `${m.km} ${LANG === 'ar' ? 'كم' : 'km'}`;
      out.push(LANG === 'ar' ? `المكانين على بعد ${kmTxt}` : `Places are ${kmTxt} apart`);
    }
    if(m.days <= 1) out.push(LANG === 'ar' ? 'التاريخين قريبين جدًا من بعض' : 'The dates are within a day of each other');
    else out.push(LANG === 'ar' ? `فرق ${m.days} يوم بين البلاغين` : `${m.days} days apart`);
    if(m.parts.text >= 30) out.push(LANG === 'ar' ? 'كلمات الوصف متشابهة' : 'The descriptions share key words');
    return out.slice(0, 4);
  }

  /* every lost report vs every found report; returns sorted, filtered */
  function find(report, all, opts = {}){
    const threshold = opts.threshold ?? 40;
    const limit = opts.limit ?? 12;
    const pool = all.filter(r => r.id !== report.id && r.kind !== report.kind && r.status !== 'closed');
    return pool
      .map(r => {
        const m = score(report, r);
        return {other: r, ...m, reasons: reasons(m, report, r)};
      })
      .filter(m => m.score >= threshold)
      .sort((x, y) => y.score - x.score)
      .slice(0, limit);
  }

  /* one side of a specific pair, used on the match detail screen */
  function pair(a, b){
    const m = score(a, b);
    return {other: b, ...m, reasons: reasons(m, a, b)};
  }

  return {norm, tokens, score, find, pair, haversine};
})();
