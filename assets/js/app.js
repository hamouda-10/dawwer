/* ============ DAWWER — shell, router, public views (server edition) ============ */
const $  = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));

const state = {route: {name: 'home', params: [], query: {}}, maps: [], draft: null, scanning: null, replyTimer: null};

function esc(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function toast(msg){
  const box = $('#toasts');
  if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}
function fmtDate(d){
  if (!d) return '';
  const date = new Date(String(d).length === 10 ? d + 'T12:00:00' : d);
  if (isNaN(date)) return '';
  return date.toLocaleDateString(LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {day: 'numeric', month: 'short', year: 'numeric'});
}
function timeAgo(iso){
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 90) return t('ago_now');
  if (diff < 3600) return t('ago_min', {n: Math.round(diff / 60)});
  if (diff < 86400) return t('ago_hour', {n: Math.round(diff / 3600)});
  const d = Math.round(diff / 86400);
  if (d === 1) return t('ago_yest');
  return t('ago_day', {n: d});
}
const photoOf = r => (r && r.photo) || './assets/img/item-other.jpg';

/* ---------- maps ---------- */
function clearMaps(){
  state.maps.forEach(m => {
    try {
      m.__dead = true;
      if (typeof m._stop === 'function') m._stop();          /* وقّف أي حركة/زوم شغالة */
      m.options.zoomAnimation = false;
      m.options.fadeAnimation = false;
      m.remove();
    } catch (e) {}
  });
  state.maps = [];
}
function baseMap(node, center, zoom){
  const map = L.map(node, {zoomControl: true, scrollWheelZoom: true, wheelPxPerZoomLevel: 90, touchZoom: true, tap: false, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false}).setView(center || [30.0444, 31.2357], zoom || 11);
  /* الخريطة بتاخد الـscroll وهي تحت الماوس، وأول ما الماوس يخرج الصفحة بتكمل عادي */
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);
  state.maps.push(map);
  return map;
}
function pin(kind){
  return L.divIcon({
    className: '',
    html: `<div class="map-pin ${kind === 'lost' ? 'lost' : 'found'}"><span></span></div>`,
    iconSize: [34, 34], iconAnchor: [17, 30], popupAnchor: [0, -26]
  });
}
function popupFor(r){
  return `<div style="min-width:190px;font-family:inherit">
    <img src="${photoOf(r)}" alt="" style="width:100%;height:96px;object-fit:cover;border-radius:8px;margin-bottom:6px" />
    <b style="font-size:13.5px;display:block;line-height:1.35">${esc(r.title)}</b>
    <span style="font-size:12px;color:#6f6559">${esc(areaName(r.area))} · ${fmtDate(r.event_date)} · ${LANG === 'ar' ? 'موقع تقريبي' : 'approximate'}</span><br/>
    <a href="#/item/${r.id}" style="font-size:12.5px;font-weight:700;color:#12433f">${t('view')} →</a>
  </div>`;
}
function drawMarkers(map, rows){
  rows.forEach(r => {
    const lat = r.approx && r.approx.lat, lng = r.approx && r.approx.lng;
    if (typeof lat !== 'number' || typeof lng !== 'number') return;
    L.marker([lat, lng], {icon: pin(r.kind)}).addTo(map).bindPopup(popupFor(r));
    L.circle([lat, lng], {radius: 420, color: '#12433f', weight: 1, opacity: .3, fillColor: '#12433f', fillOpacity: .05}).addTo(map);
  });
  const pts = rows.map(r => r.approx).filter(a => a && typeof a.lat === 'number').map(a => [a.lat, a.lng]);
  if (pts.length > 1) {
    const lats = pts.map(p => p[0]), lngs = pts.map(p => p[1]);
    const spread = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs));
    if (spread <= 0.85) map.fitBounds(pts, {padding: [46, 46], maxZoom: 13});
  } else if (pts.length === 1) {
    map.setView(pts[0], 14);
  }
}

/* ---------- components ---------- */
document.addEventListener('click', async (e) => {
  const btn = e.target.closest && e.target.closest('.rc-chat');
  if (!btn) return;
  e.preventDefault();
  if (!window.Store || !Store.user) { location.hash = '#/login?next=' + encodeURIComponent('#/explore'); return; }
  btn.disabled = true;
  try {
    const res = await API.post('/reports/' + encodeURIComponent(btn.dataset.report) + '/thread', {});
    location.hash = '#/thread/' + res.thread_id;
  } catch (err) {
    btn.disabled = false;
    toast(err && err.message ? err.message : 'حصلت مشكلة، جرّب تاني');
  }
});
/* صورة محمية بالجلسة: لو مش متاحة لحسابك بنحط بديل بدل ما تبان مكسورة */
document.addEventListener('error', (e) => {
  const el = e.target;
  if (!el || el.tagName !== 'IMG' || el.dataset.fbDone) return;
  const src = el.getAttribute('src') || '';
  if (src.indexOf('/api/photos/') === -1 && src.indexOf('/api/avatars/') === -1) return;
  el.dataset.fbDone = '1';
  el.src = el.classList.contains('avatar-img') ? './assets/img/logo.svg' : './assets/img/item-other.jpg';
}, true);
function reportCard(r){
  const own = window.Store && Store.user && r.owner_id === Store.user.id;
  return `<div class="rc-wrap reveal">
  <a class="rc" href="#/item/${r.id}">
    <div class="rc-media">
      <img src="${photoOf(r)}" alt="${esc(r.title)}" loading="lazy" />
      <div class="rc-badges"><span class="pill ${r.kind === 'lost' ? 'pill-lost' : 'pill-found'}">${r.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span></div>
      ${r.match ? `<span class="rc-score">${r.match.score}% ${t('score')}</span>` : ''}
    </div>
    <div class="rc-body">
      <span class="rc-cat">${catName(r.category)}</span>
      <span class="rc-title">${esc(r.title)}</span>
      <span class="rc-desc">${esc(r.description)}</span>
      <div class="rc-meta">
        <span>${icon('pin')}${esc(areaName(r.area))}</span>
        <span>${icon('clock')}${timeAgo(r.created_at)}</span>
      </div>
    </div>
  </a>
  ${own ? '' : `<button type="button" class="rc-chat" data-report="${r.id}" aria-label="${LANG === 'ar' ? 'كلّم صاحب البلاغ' : 'Message the owner'}">${icon('chat')}<span>${LANG === 'ar' ? 'كلّم' : 'Chat'}</span></button>`}
  </div>`;
}
function emptyState(iconName, text, cta){
  return `<div class="empty">${icon(iconName)}<p>${text}</p>${cta || ''}</div>`;
}
function statusPill(r){
  const map = {open: 'pill-neutral', closed: 'pill-found'};
  return `<span class="pill ${map[r.status] || 'pill-neutral'}">${t('status_' + r.status)}</span>`;
}
function footerHTML(){
  return `<footer class="footer">
    <div class="wrap">
      <div class="footer-grid">
        <div>
          <div class="brand" style="margin-bottom:12px">
            <img src="./assets/img/logo.svg" alt="" class="brand-mark" width="40" height="40" />
            <span class="brand-text"><span class="brand-ar">دَوَّر</span><span class="brand-en">DAWWER</span></span>
          </div>
          <p style="font-size:13.5px;max-width:34ch">${t('footer_about')}</p>
        </div>
        <div>
          <h4>${t('footer_product')}</h4>
          <ul>
            <li><a href="#/how">${t('footer_how')}</a></li>
            <li><a href="#/explore">${t('footer_explore')}</a></li>
            <li><a href="#/report">${t('footer_report')}</a></li>
            <li><a href="#/matches">${t('nav_matches')}</a></li>
          </ul>
        </div>
        <div>
          <h4>${t('footer_help')}</h4>
          <ul>
            <li><a href="#/about">${t('footer_safety')}</a></li>
            <li><a href="#/notifications">${t('nav_alerts')}</a></li>
            <li><a href="#/profile">${t('nav_profile')}</a></li>
          </ul>
        </div>
        <div>
          <h4>${t('footer_legal')}</h4>
          <ul>
            <li><a href="#/about">${t('footer_terms')}</a></li>
            <li><a href="#/about">${t('footer_privacy')}</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© ${new Date().getFullYear()} DAWWER · ${t('footer_rights')}</span>
        <span>${t('score_server')}</span>
      </div>
    </div>
  </footer>`;
}

/* ================= public views ================= */
const views = {};

views.home = {
  title: 'دَوَّر | منصة المفقودات والمعثورات',
  async render(){
    let reports = [];
    try { reports = (await API.get('/reports?limit=6')).reports; } catch (e) {}
    let stats = Store.stats;
    try { stats = await API.get('/stats'); Store.stats = stats; } catch (e) {}
    const rate = stats.reports ? Math.round((stats.returned / stats.reports) * 100) : 0;
    return `
    <section class="hero">
      <div class="hero-media"><img src="./assets/img/hero.jpg" alt="" /></div>
      <div class="hero-inner">
        <span class="hero-badge">${icon('spark')} ${t('hero_badge')}</span>
        <h1>${t('hero_title')}</h1>
        <p class="lead">${t('hero_lead')}</p>
        <form class="hero-search" id="heroSearch" role="search">
          <div class="field">${icon('search')}<input id="heroQ" type="search" placeholder="${t('hero_search_ph')}" aria-label="${t('hero_search_ph')}" /></div>
          <div class="field" style="flex:0 0 auto">
            <select id="heroCat" aria-label="${t('q_cat')}">
              <option value="">${t('hero_all_cats')}</option>
              ${CATS.map(c => `<option value="${c.id}">${c[LANG]}</option>`).join('')}
            </select>
          </div>
          <button class="btn btn-primary" type="submit">${t('hero_search_btn')}</button>
        </form>
        <div class="hero-cta">
          <a class="btn btn-primary" href="#/report?kind=lost">${icon('search')} ${t('cta_lost')}</a>
          <a class="btn btn-light" href="#/report?kind=found">${icon('heart')} ${t('cta_found')}</a>
        </div>
        <div class="hero-stats">
          <div class="stat"><b>${stats.reports}</b><span>${t('stat_reports')}</span></div>
          <div class="stat"><b>${stats.returned}</b><span>${t('stat_returned')}</span></div>
          <div class="stat"><b>${rate}%</b><span>${t('stat_rate')}</span></div>
          <div class="stat"><b>${stats.users}</b><span>${LANG === 'ar' ? 'مستخدم مسجل' : 'members'}</span></div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="reveal" style="max-width:62ch">
          <span class="eyebrow">${LANG === 'ar' ? 'الطريقة' : 'The method'}</span>
          <h2 class="h2">${t('how_title')}</h2>
          <p class="lead" style="margin-top:12px">${t('how_lead')}</p>
        </div>
        <div class="steps" style="margin-top:34px">
          ${[1,2,3,4].map(i => `
            <div class="step reveal">
              <div class="step-ic">${icon(['search','route','shield','qr'][i-1])}</div>
              <div class="n">0${i}</div>
              <h3>${t('how_' + i + '_t')}</h3>
              <p>${t('how_' + i + '_d')}</p>
            </div>`).join('')}
        </div>
      </div>
    </section>

    <section class="section tight" style="background:var(--paper-2)">
      <div class="wrap">
        <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap">
          <div class="reveal">
            <span class="eyebrow">${LANG === 'ar' ? 'آخر الأخبار' : 'Latest'}</span>
            <h2 class="h2">${t('latest_title')}</h2>
          </div>
          <a class="btn btn-ghost reveal" href="#/explore">${t('view_all')} ${icon('arrow')}</a>
        </div>
        ${reports.length
          ? `<div class="grid grid-3" style="margin-top:30px">${reports.map(reportCard).join('')}</div>`
          : `<div style="margin-top:26px" class="card reveal">${emptyState('docs', t('empty_reports'), `<a class="btn btn-teal btn-sm" href="#/report">${t('cta_btn')}</a>`)}</div>`}
      </div>
    </section>

    <section class="section tight" style="background:var(--paper-2)">
      <div class="wrap">
        <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap">
          <div class="reveal">
            <span class="eyebrow">${LANG === 'ar' ? 'على الخريطة' : 'On the map'}</span>
            <h2 class="h2">${LANG === 'ar' ? 'شوف البلاغات القريبة منك' : 'See what was lost nearby'}</h2>
          </div>
          <a class="btn btn-ghost reveal" href="#/explore">${t('view_all')} ${icon('arrow')}</a>
        </div>
        <div class="map-canvas reveal" id="homeMap" style="height:400px;margin-top:24px"></div>
        <p class="hint" style="margin-top:10px">${LANG === 'ar' ? 'المواقع تقريبية، والمكان الدقيق بيظهر لصاحب البلاغ بس. حرّك الماوس على الخريطة عشان تعمل زوم.' : 'Locations are approximate. Hover the map to zoom with the wheel.'}</p>
      </div>
    </section>

    <section class="section">
      <div class="wrap split">
        <div class="split-media reveal">
          <img src="./assets/img/return-scene.jpg" alt="" />
          <span class="tag">${icon('check')} ${LANG === 'ar' ? 'تسليم موثّق بكود QR' : 'Handover confirmed by QR'}</span>
        </div>
        <div class="reveal">
          <span class="eyebrow">${LANG === 'ar' ? 'المطابقة' : 'Matching'}</span>
          <h2 class="h2">${t('match_title')}</h2>
          <p class="lead" style="margin-top:12px">${t('match_lead')}</p>
          <ul class="ticks">
            <li>${icon('check')}<span>${t('match_b1')}</span></li>
            <li>${icon('check')}<span>${t('match_b2')}</span></li>
            <li>${icon('check')}<span>${t('match_b3')}</span></li>
            <li>${icon('check')}<span>${t('match_b4')}</span></li>
          </ul>
        </div>
      </div>
    </section>

    <section class="section tight" style="background:var(--paper-2)">
      <div class="wrap">
        <div class="reveal" style="max-width:60ch">
          <span class="eyebrow">${LANG === 'ar' ? 'الأمان' : 'Safety'}</span>
          <h2 class="h2">${t('trust_title')}</h2>
          <p class="lead" style="margin-top:10px">${t('trust_lead')}</p>
        </div>
        <div class="steps" style="margin-top:30px">
          ${['lock','shield','qr','user'].map((ic, i) => `<div class="step reveal"><div class="step-ic">${icon(ic)}</div><p style="font-size:14.5px;color:var(--ink-soft)">${t('trust_b' + (i + 1))}</p></div>`).join('')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="cta-band reveal">
          <div style="display:flex;gap:24px;align-items:center;justify-content:space-between;flex-wrap:wrap">
            <div>
              <h2 class="h2" style="max-width:22ch">${t('cta_title')}</h2>
              <p class="lead on-dark" style="margin-top:10px;color:#cfc8b9">${t('cta_lead')}</p>
            </div>
            <a class="btn btn-primary" href="#/report">${icon('plus')} ${t('cta_btn')}</a>
          </div>
        </div>
      </div>
    </section>`;
  },
  after(){
    const hm = $('#homeMap');
    if (hm && window.L) {
      const m = baseMap(hm, [30.0444, 31.2357], 11);
      API.get('/reports?limit=60').then(d => drawMarkers(m, d.reports || [])).catch(() => {});
    }
    const form = $('#heroSearch');
    if (form) form.addEventListener('submit', e => {
      e.preventDefault();
      const q = $('#heroQ').value.trim(), cat = $('#heroCat').value;
      location.hash = `#/explore?q=${encodeURIComponent(q)}${cat ? '&cat=' + cat : ''}`;
    });
  }
};

views.explore = {
  title: 'استكشف | دَوَّر',
  async render(){
    const q = state.route.query;
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap">
        <div class="reveal">
          <span class="eyebrow">${LANG === 'ar' ? 'كل البلاغات' : 'All reports'}</span>
          <h1 class="h1" style="font-size:clamp(30px,4.4vw,48px)">${t('explore_title')}</h1>
          <p class="lead" style="margin-top:10px">${t('explore_lead')}</p>
        </div>
        <div class="card reveal" style="padding:16px;margin-top:26px;display:grid;gap:12px">
          <div class="filters-row" style="display:grid;grid-template-columns:1.4fr .8fr .8fr .8fr;gap:10px">
            <div style="display:flex;align-items:center;gap:8px;border:1px solid var(--line-strong);border-radius:12px;padding-inline:12px;background:#fff">
              ${icon('search')}<input class="input" id="fq" style="border:0;padding:11px 0" placeholder="${t('search_ph')}" value="${esc(q.q || '')}" />
            </div>
            <button id="fcat" data-value="${esc(q.cat || '')}" data-cat="1"></button>
            <button id="fgov" data-value="${esc(q.gov || '')}"></button>
            <button id="fdate" data-value=""></button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <button class="chip active" data-kind="all">${t('filter_all')}</button>
            <button class="chip" data-kind="lost">${t('filter_lost')}</button>
            <button class="chip" data-kind="found">${t('filter_found')}</button>
            <span style="margin-inline-start:auto;font-size:13px;color:var(--muted)" id="resultCount"></span>
          </div>
        </div>
        <div class="map-shell reveal" style="margin-top:18px">
          <div class="map-canvas" id="exploreMap" style="height:420px"></div>
          <aside class="map-side" style="max-height:420px">
            <div class="map-side-head"><b style="font-size:14px">${t('map_title')}</b><span class="hint">${LANG === 'ar' ? 'مواقع تقريبية' : 'approximate pins'}</span></div>
            <div class="map-list" id="exploreMapList"></div>
          </aside>
        </div>
        <div class="grid grid-3" id="exploreResults" style="margin-top:26px"></div>
      </div>
    </section>`;
  },
  after(){
    const map = baseMap($('#exploreMap'), [30.0444, 31.2357], 11);
    const results = $('#exploreResults');
    const list = $('#exploreMapList');
    const count = $('#resultCount');
    let kind = 'all';
    let rows = [];

    const paint = () => {
      count.textContent = `${rows.length} ${t('results')}`;
      results.innerHTML = rows.length ? rows.map(reportCard).join('')
        : emptyState('search', t('no_results'), `<a class="btn btn-teal btn-sm" href="#/report">${t('cta_btn')}</a>`);
      map.eachLayer(l => { if (l instanceof L.Marker || l instanceof L.Circle) map.removeLayer(l); });
      drawMarkers(map, rows);
      list.innerHTML = rows.length ? rows.slice(0, 20).map(r => `
        <button class="map-item" data-id="${r.id}">
          <img src="${photoOf(r)}" alt="" />
          <span><span class="t">${esc(r.title)}</span><span class="m">${esc(areaName(r.area))} · ${fmtDate(r.event_date)}</span></span>
        </button>`).join('') : `<p class="hint" style="padding:14px">${t('no_results')}</p>`;
      $$('.map-item', list).forEach(btn => btn.addEventListener('click', () => {
        const r = rows.find(x => x.id === btn.dataset.id);
        if (r && r.approx) map.setView([r.approx.lat, r.approx.lng], 14, {animate: true});
      }));
      observeReveals();
    };

    const load = async () => {
      const params = new URLSearchParams();
      if (kind !== 'all') params.set('kind', kind);
      const catVal = $('#fcat').dataset.value || '';
      const govVal = $('#fgov').dataset.value || '';
      const dateVal = $('#fdate').dataset.value || '';
      if (catVal) params.set('cat', catVal);
      if (govVal) params.set('gov', govVal);
      if (dateVal) params.set('days', dateVal);
      if ($('#fq').value.trim()) params.set('q', $('#fq').value.trim());
      params.set('limit', '60');
      results.innerHTML = `<p class="hint">${t('loading')}</p>`;
      try {
        rows = (await API.get('/reports?' + params.toString())).reports;
      } catch (e) { rows = []; toast(t('error_generic')); }
      paint();
    };

    $('#fq').addEventListener('input', debounce(load, 280));
    if (window.DAWWER && DAWWER.simplePicker) {
      DAWWER.simplePicker('#fcat', {
        title: LANG === 'ar' ? 'التصنيف' : 'Category',
        placeholder: LANG === 'ar' ? 'كل التصنيفات' : 'All categories',
        rows: CATS.map(c => c[LANG]),
        onChange(label) {
          const hit = CATS.find(c => c[LANG] === label);
          $('#fcat').dataset.value = hit ? hit.id : '';
          load();
        }
      });
      DAWWER.simplePicker('#fgov', {
        title: LANG === 'ar' ? 'المحافظة' : 'Governorate',
        placeholder: LANG === 'ar' ? 'كل المحافظات' : 'All governorates',
        loader: async () => (await API.get('/geo/govs')).govs.map(g => g.name_ar),
        onChange(label) { $('#fgov').dataset.value = label || ''; load(); }
      });
      DAWWER.simplePicker('#fdate', {
        title: LANG === 'ar' ? 'التاريخ' : 'Date',
        placeholder: LANG === 'ar' ? 'أي وقت' : 'Any time',
        rows: LANG === 'ar' ? ['أي وقت', 'آخر ٧ أيام', 'آخر ٣٠ يوم'] : ['Any time', 'Last 7 days', 'Last 30 days'],
        onChange(label) {
          $('#fdate').dataset.value = label === 'آخر ٧ أيام' || label === 'Last 7 days' ? '7' : (label === 'آخر ٣٠ يوم' || label === 'Last 30 days' ? '30' : '');
          load();
        }
      });
    }
    $$('.chip[data-kind]').forEach(chip => chip.addEventListener('click', () => {
      $$('.chip[data-kind]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      kind = chip.dataset.kind;
      load();
    }));
    load();
  }
};

function debounce(fn, ms){
  let h;
  return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); };
}

views.how = {
  title: 'إزاي بيشتغل | دَوَّر',
  render(){
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 40px)">
      <div class="wrap">
        <span class="eyebrow">${LANG === 'ar' ? 'الدليل' : 'Guide'}</span>
        <h1 class="h1" style="font-size:clamp(30px,4.6vw,52px);max-width:18ch">${t('how_title')}</h1>
        <p class="lead" style="margin-top:14px">${t('how_lead')}</p>
        <div class="grid grid-2" style="margin-top:34px">
          ${[1,2,3,4].map(i => `
            <div class="card reveal" style="padding:26px">
              <div class="step-ic">${icon(['search','route','shield','qr'][i-1])}</div>
              <h3 class="h3" style="margin-bottom:8px">${t('how_' + i + '_t')}</h3>
              <p style="color:var(--muted)">${t('how_' + i + '_d')}</p>
            </div>`).join('')}
        </div>
        <div class="split" style="margin-top:56px">
          <div class="split-media reveal"><img src="./assets/img/found-scene.jpg" alt="" /></div>
          <div class="reveal">
            <span class="eyebrow">${LANG === 'ar' ? 'المطابقة' : 'Matching'}</span>
            <h2 class="h2">${t('match_title')}</h2>
            <p class="lead" style="margin-top:12px">${t('match_lead')}</p>
            <ul class="ticks">
              <li>${icon('check')}<span>${t('match_b1')}</span></li>
              <li>${icon('check')}<span>${t('match_b2')}</span></li>
              <li>${icon('check')}<span>${t('match_b3')}</span></li>
              <li>${icon('check')}<span>${t('match_b4')}</span></li>
            </ul>
            <div class="notice" style="margin-top:18px">${icon('spark')}<span>${t('score_server')}</span></div>
          </div>
        </div>
      </div>
    </section>`;
  }
};

views.about = {
  title: 'عن المنصة | دَوَّر',
  render(){
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 40px)">
      <div class="wrap">
        <span class="eyebrow">${LANG === 'ar' ? 'عن المنصة' : 'About'}</span>
        <h1 class="h1" style="font-size:clamp(30px,4.6vw,52px);max-width:20ch">${LANG === 'ar' ? 'الغرض يرجع لصاحبه، بأمان.' : 'Things go back to their owners, safely.'}</h1>
        <p class="lead" style="margin-top:14px">${t('footer_about')}</p>
        <div class="grid grid-2" style="margin-top:34px">
          <div class="card reveal" style="padding:26px">
            <h3 class="h3">${t('trust_title')}</h3>
            <ul class="ticks">
              <li>${icon('check')}<span>${t('trust_b1')}</span></li>
              <li>${icon('check')}<span>${t('trust_b2')}</span></li>
              <li>${icon('check')}<span>${t('trust_b3')}</span></li>
              <li>${icon('check')}<span>${t('trust_b4')}</span></li>
            </ul>
          </div>
          <div class="card reveal" style="padding:26px">
            <h3 class="h3">${LANG === 'ar' ? 'نصائح قبل التسليم' : 'Before you hand over'}</h3>
            <ul class="ticks">
              <li>${icon('pin')}<span>${LANG === 'ar' ? 'اتقابلوا في مكان عام مزدحم ووقت النهار.' : 'Meet in a busy public place, in daylight.'}</span></li>
              <li>${icon('shield')}<span>${LANG === 'ar' ? 'متسلمش الغرض قبل ما يتم تأكيد كود التسليم على السيرفر.' : 'Do not hand it over before the server confirms the code.'}</span></li>
              <li>${icon('lock')}<span>${LANG === 'ar' ? 'متشاركش رقمك أو بياناتك البنكية في المحادثة.' : 'Never share your number or bank details in the chat.'}</span></li>
              <li>${icon('heart')}<span>${LANG === 'ar' ? 'لو حسّيت بأي شك، سلّم في قسم شرطة.' : 'If anything feels off, hand over at a police station.'}</span></li>
            </ul>
          </div>
        </div>
        <div class="card reveal" style="padding:26px;margin-top:22px">
          <h3 class="h3">${LANG === 'ar' ? 'البنية التقنية' : 'Under the hood'}</h3>
          <p style="color:var(--muted);margin-top:8px">${LANG === 'ar'
            ? 'دَوَّر موقع ثابت سريع + API على Cloudflare Pages Functions وقاعدة بيانات D1 (SQLite). الخريطة OpenStreetMap عبر Leaflet، وتوليد/قراءة QR جوه المتصفح، وكل حاجة بدون أي خدمة مدفوعة.'
            : 'Dawwer is a fast static site plus an API on Cloudflare Pages Functions with a D1 (SQLite) database. OpenStreetMap via Leaflet, QR generation and scanning in the browser, with no paid service.'}</p>
        </div>
      </div>
    </section>`;
  }
};

views.notFound = {
  title: 'دَوَّر',
  render(){
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('search', t('not_found_title'), `<a class="btn btn-teal btn-sm" href="#/">${t('back_home')}</a>`)}</div></section>`;
  }
};

/* ---------- router ---------- */
function parseHash(){
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const query = {};
  if (qs) qs.split('&').forEach(pair => {
    const [k, v] = pair.split('=');
    if (k) query[decodeURIComponent(k)] = decodeURIComponent(v || '');
  });
  return {name: parts[0] || 'home', params: parts.slice(1), query};
}

function setActiveNav(name){
  const map = {home: 'home', explore: 'explore', how: 'how', about: 'about', matches: 'matches', my: 'my', messages: 'messages'};
  const key = map[name] || '';
  $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === key));
}

function observeReveals(){
  const items = $$('.reveal:not(.in)');
  if (!('IntersectionObserver' in window)) { items.forEach(i => i.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, {rootMargin: '0px 0px -8% 0px', threshold: 0.08});
  items.forEach(i => io.observe(i));
}

async function render(){
  clearMaps();
  if (state.scanning && state.scanning.stop) state.scanning.stop();
  state.scanning = null;

  const route = parseHash();
  state.route = route;
  const view = views[route.name] || views.notFound;
  document.title = view.title || 'دَوَّر';
  const nav = $('#nav');
  if (nav) nav.classList.toggle('solid', route.name !== 'home' || window.scrollY > 40);
  setActiveNav(route.name);
  paintSession();
  /* اللوجو: refresh كامل ويرجّع الرئيسية من الأول */
  document.querySelectorAll('a.brand, .brand').forEach(el => {
    if (el.tagName !== 'A') return;
    el.addEventListener('click', ev => {
      ev.preventDefault();
      try { history.replaceState(null, '', location.pathname + location.search + '#/'); } catch (e) { location.hash = '#/'; }
      window.scrollTo(0, 0);
      location.reload();
    });
  });

  const main = $('#main');
  if (!main.dataset.painted) main.innerHTML = `<div class="wrap" style="padding-top:calc(var(--nav-h) + 60px)"><p class="hint">${t('loading')}</p></div>`;
  try {
    const html = await view.render();
    main.innerHTML = html + footerHTML();
    main.dataset.painted = '1';
    window.scrollTo({top: 0});
    observeReveals();
    paintSession();
    if (view.after) await view.after();
  } catch (e) {
    console.error('render_failed', e);
    main.innerHTML = `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('search', t('error_generic'), `<a class="btn btn-teal btn-sm" href="#/">${t('back_home')}</a>`)}</div></section>` + footerHTML();
  }
}

async function setLang(lang){
  LANG = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('#langBtn').textContent = lang === 'ar' ? 'EN' : 'ع';
  localStorage.setItem('dawwer_lang', lang);
  render();
}

async function boot(){
  const saved = localStorage.getItem('dawwer_lang') || 'ar';
  LANG = saved;
  document.documentElement.lang = saved;
  document.documentElement.dir = saved === 'ar' ? 'rtl' : 'ltr';
  $('#langBtn').textContent = saved === 'ar' ? 'EN' : 'ع';

  await refreshSession();
  startPolling();

  window.addEventListener('hashchange', render);
  $('#langBtn').addEventListener('click', () => setLang(LANG === 'ar' ? 'en' : 'ar'));
  window.addEventListener('scroll', () => {
    const r = parseHash();
    $('#nav').classList.toggle('solid', r.name !== 'home' || window.scrollY > 40);
  }, {passive: true});
  const logout = $('#logoutBtn');
  if (logout) logout.addEventListener('click', async () => {
    await API.post('/auth/logout');
    Store.user = null; Store.unread = 0;
    paintSession();
    toast(t('auth_logout_done'));
    location.hash = '#/';
    render();
  });
  render();
}

document.addEventListener('DOMContentLoaded', boot);
