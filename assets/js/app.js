/* ============ DAWWER — app shell, router and views ============ */
const $  = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));

const state = {
  reports: [], threads: [], profile: null, lang: 'ar',
  route: {name: 'home', params: [], query: {}},
  maps: [], explore: null, draft: null, scanning: null, replyTimer: null
};

/* ---------- small helpers ---------- */
function esc(s){
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function toast(msg){
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}
function fmtDate(d){
  if(!d) return '';
  const date = new Date(d + (String(d).length === 10 ? 'T12:00:00' : ''));
  return date.toLocaleDateString(LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {day:'numeric', month:'short', year:'numeric'});
}
function timeAgo(iso){
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if(diff < 90) return t('ago_now');
  if(diff < 3600) return t('ago_min', {n: Math.round(diff/60)});
  if(diff < 86400) return t('ago_hour', {n: Math.round(diff/3600)});
  const d = Math.round(diff/86400);
  if(d === 1) return t('ago_yest');
  return t('ago_day', {n: d});
}
const photoOf = r => (r.photos && r.photos[0]) || './assets/img/item-other.jpg';

/* public cards and the map only ever show an approximate spot (~150-320 m),
   derived from the report id so it stays stable between renders */
function approxCoords(r){
  if(!r || typeof r.lat !== 'number') return null;
  const str = String(r.id);
  let h = 0;
  for(let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 100000;
  const ang = (h % 360) * Math.PI / 180;
  const dist = 0.0013 + ((h % 97) / 97) * 0.0016;
  return [r.lat + Math.cos(ang) * dist, r.lng + Math.sin(ang) * dist];
}
const myReports = () => state.reports.filter(r => r.mine);
const openReports = () => state.reports.filter(r => r.status !== 'closed');
const unreadCount = () => state.threads.reduce((n, th) => n + (th.unread || 0), 0);

/* ---------- map helpers ---------- */
function clearMaps(){
  state.maps.forEach(m => { try { m.remove(); } catch(e){} });
  state.maps = [];
}
function baseMap(node, center, zoom){
  const map = L.map(node, {zoomControl: true, scrollWheelZoom: false, attributionControl: true})
    .setView(center || [30.0444, 31.2357], zoom || 11);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).addTo(map);
  state.maps.push(map);
  return map;
}
function fitOrKeep(map, rows){
  const pts = rows.map(approxCoords).filter(Boolean);
  if(pts.length < 2) return;
  const lats = pts.map(p => p[0]), lngs = pts.map(p => p[1]);
  const spread = Math.max(Math.max(...lats) - Math.min(...lats), Math.max(...lngs) - Math.min(...lngs));
  if(spread <= 0.85) map.fitBounds(pts, {padding: [46, 46], maxZoom: 13});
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
    <span style="font-size:12px;color:#6f6559">${esc(areaName(r.area))} · ${fmtDate(r.date)}</span><br/>
    <a href="#/item/${r.id}" style="font-size:12.5px;font-weight:700;color:#12433f">${t('view')} →</a>
  </div>`;
}

/* ---------- components ---------- */
function reportCard(r, extra = {}){
  const m = extra.match;
  return `<a class="rc reveal" href="#/item/${r.id}">
    <div class="rc-media">
      <img src="${photoOf(r)}" alt="${esc(r.title)}" loading="lazy" />
      <div class="rc-badges">
        <span class="pill ${r.kind === 'lost' ? 'pill-lost' : 'pill-found'}">${r.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
      </div>
      ${m ? `<span class="rc-score">${m.score}% ${t('score')}</span>` : ''}
    </div>
    <div class="rc-body">
      <span class="rc-cat">${catName(r.category)}</span>
      <span class="rc-title">${esc(LANG === 'ar' ? r.title : (r.titleEn || r.title))}</span>
      <span class="rc-desc">${esc(LANG === 'ar' ? r.description : (r.descriptionEn || r.description))}</span>
      <div class="rc-meta">
        <span>${icon('pin')}${esc(areaName(r.area))}</span>
        <span>${icon('clock')}${timeAgo(r.createdAt)}</span>
      </div>
    </div>
  </a>`;
}
function statusPill(r){
  const map = {open: 'pill-neutral', matched: 'pill-gold', claimed: 'pill-gold', closed: 'pill-found'};
  return `<span class="pill ${map[r.status] || 'pill-neutral'}">${t('status_' + r.status)}</span>`;
}
function emptyState(iconName, text, cta){
  return `<div class="empty">${icon(iconName)}<p>${text}</p>${cta || ''}</div>`;
}

/* ---------- footer ---------- */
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
          <p style="margin-top:14px"><span class="demo-note">${icon('lock')} ${t('demo_note')}</span></p>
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
            <li><a href="#/about">${t('footer_contact')}</a></li>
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
        <span>${t('demo_banner')}</span>
      </div>
    </div>
  </footer>`;
}

/* ================= views ================= */
const views = {};

/* ----- home ----- */
views.home = {
  title: 'دَوَّر | منصة المفقودات والمعثورات',
  render(){
    const live = openReports();
    const latest = [...live].sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
    const closed = state.reports.filter(r => r.status === 'closed').length;
    const rate = state.reports.length ? Math.round(closed / state.reports.length * 100) : 0;
    const mapReports = live.slice(0, 12);

    return `
    <section class="hero">
      <div class="hero-media"><img src="./assets/img/hero.jpg" alt="مفاتيح على رصيف مبلول وقت الغروب" /></div>
      <div class="hero-inner">
        <span class="hero-badge">${icon('spark')} ${t('hero_badge')}</span>
        <h1>${t('hero_title')}</h1>
        <p class="lead">${t('hero_lead')}</p>
        <form class="hero-search" id="heroSearch" role="search">
          <div class="field">
            ${icon('search')}
            <input id="heroQ" type="search" placeholder="${t('hero_search_ph')}" aria-label="${t('hero_search_ph')}" />
          </div>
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
          <div class="stat"><b>${state.reports.length}</b><span>${t('stat_reports')}</span></div>
          <div class="stat"><b>${closed}</b><span>${t('stat_returned')}</span></div>
          <div class="stat"><b>${rate}%</b><span>${t('stat_rate')}</span></div>
          <div class="stat"><b>${AREAS.length}</b><span>${LANG === 'ar' ? 'منطقة مغطاة' : 'areas covered'}</span></div>
        </div>
      </div>
    </section>

    <section class="section" id="how">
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
            <p class="lead" style="margin-top:10px">${t('latest_lead')}</p>
          </div>
          <a class="btn btn-ghost reveal" href="#/explore">${t('view_all')} ${icon('arrow')}</a>
        </div>
        <div class="grid grid-3" style="margin-top:30px">
          ${latest.map(r => reportCard(r)).join('')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="reveal" style="max-width:60ch;margin-bottom:26px">
          <span class="eyebrow">${LANG === 'ar' ? 'الخريطة' : 'The map'}</span>
          <h2 class="h2">${t('map_title')}</h2>
          <p class="lead" style="margin-top:10px">${t('map_lead')}</p>
        </div>
        <div class="map-shell reveal">
          <div class="map-canvas" id="homeMap"></div>
          <aside class="map-side">
            <div class="map-side-head">
              <b style="font-size:14px">${LANG === 'ar' ? 'أحدث البلاغات على الخريطة' : 'Newest reports on the map'}</b>
              <div class="chips">
                <button class="chip active" data-kind="all">${t('filter_all')}</button>
                <button class="chip" data-kind="lost">${t('filter_lost')}</button>
                <button class="chip" data-kind="found">${t('filter_found')}</button>
              </div>
            </div>
            <div class="map-list" id="homeMapList"></div>
          </aside>
        </div>
      </div>
    </section>

    <section class="section tight">
      <div class="wrap split">
        <div class="split-media reveal">
          <img src="./assets/img/return-scene.jpg" alt="شخص بيرجّع شنطة لصاحبها" />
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
          <p class="hint" style="margin-top:14px">${t('match_b5')}</p>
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
          ${['lock','shield','qr','user'].map((ic, i) => `
            <div class="step reveal">
              <div class="step-ic">${icon(ic)}</div>
              <p style="font-size:14.5px;color:var(--ink-soft)">${t('trust_b' + (i+1))}</p>
            </div>`).join('')}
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
    const node = $('#homeMap');
    if(!node) return;
    const map = baseMap(node, [30.0444, 31.2357], 11);
    const list = $('#homeMapList');
    const current = openReports().slice(0, 12);
    const draw = (kind) => {
      map.eachLayer(l => { if(l instanceof L.Marker) map.removeLayer(l); });
      const rows = kind === 'all' ? current : current.filter(r => r.kind === kind);
      list.innerHTML = rows.length ? rows.map(r => `
        <button class="map-item" data-id="${r.id}">
          <img src="${photoOf(r)}" alt="" />
          <span><span class="t">${esc(LANG === 'ar' ? r.title : (r.titleEn || r.title))}</span>
          <span class="m">${esc(areaName(r.area))} · ${timeAgo(r.createdAt)}</span></span>
        </button>`).join('') : `<p class="hint" style="padding:14px">${t('no_results')}</p>`;
      rows.forEach(r => {
        const c = approxCoords(r);
        if(c){
          L.marker(c, {icon: pin(r.kind)}).addTo(map).bindPopup(popupFor(r));
          L.circle(c, {radius: 420, color: '#12433f', weight: 1, opacity: .35, fillColor: '#12433f', fillOpacity: .05}).addTo(map);
        }
      });
      fitOrKeep(map, rows);
      $$('.map-item', list).forEach(btn => btn.addEventListener('click', () => {
        const r = rows.find(x => x.id === btn.dataset.id);
        const c = approxCoords(r);
        if(c) map.setView(c, 14, {animate: true});
      }));
    };
    draw('all');
    $$('.map-side .chip').forEach(chip => chip.addEventListener('click', () => {
      $$('.map-side .chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      draw(chip.dataset.kind);
    }));
    $('#heroSearch').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = $('#heroQ').value.trim(), cat = $('#heroCat').value;
      location.hash = `#/explore?q=${encodeURIComponent(q)}${cat ? '&cat=' + cat : ''}`;
    });
  }
};

/* ----- explore ----- */
views.explore = {
  title: 'استكشف | دَوَّر',
  render(){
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
          <div style="display:grid;grid-template-columns:1.4fr .8fr .8fr .8fr;gap:10px" class="filters-row">
            <div style="display:flex;align-items:center;gap:8px;border:1px solid var(--line-strong);border-radius:12px;padding-inline:12px;background:#fff">
              ${icon('search')}
              <input class="input" id="fq" style="border:0;padding:11px 0" placeholder="${t('search_ph')}" value="${esc(q.q || '')}" />
            </div>
            <select class="select" id="fcat">
              <option value="">${t('cat_any')}</option>
              ${CATS.map(c => `<option value="${c.id}" ${q.cat === c.id ? 'selected' : ''}>${c[LANG]}</option>`).join('')}
            </select>
            <select class="select" id="farea">
              <option value="">${t('area_any')}</option>
              ${AREAS.map(a => `<option value="${a.id}" ${q.area === a.id ? 'selected' : ''}>${a[LANG]}</option>`).join('')}
            </select>
            <select class="select" id="fdate">
              <option value="">${t('date_any')}</option>
              <option value="7">${t('date_7')}</option>
              <option value="30">${t('date_30')}</option>
            </select>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <button class="chip active" data-kind="all">${t('filter_all')}</button>
            <button class="chip" data-kind="lost">${t('filter_lost')}</button>
            <button class="chip" data-kind="found">${t('filter_found')}</button>
            <span style="margin-inline-start:auto;font-size:13px;color:var(--muted)" id="resultCount"></span>
            <button class="btn btn-ghost btn-sm" id="resetFilters">${t('reset')}</button>
          </div>
        </div>

        <div class="map-shell reveal" style="margin-top:18px">
          <div class="map-canvas" id="exploreMap" style="height:420px"></div>
          <aside class="map-side" style="max-height:420px">
            <div class="map-side-head"><b style="font-size:14px">${t('map_title')}</b><span class="hint" id="mapHint"></span></div>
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

    const readFilters = () => ({
      q: $('#fq').value.trim(),
      cat: $('#fcat').value,
      area: $('#farea').value,
      date: $('#fdate').value
    });

    const apply = () => {
      const f = readFilters();
      let rows = openReports();
      if(kind !== 'all') rows = rows.filter(r => r.kind === kind);
      if(f.cat) rows = rows.filter(r => r.category === f.cat);
      if(f.area) rows = rows.filter(r => r.area === f.area);
      if(f.date){
        const days = parseInt(f.date, 10);
        const cut = Date.now() - days * 86400000;
        rows = rows.filter(r => new Date(r.createdAt).getTime() >= cut);
      }
      if(f.q){
        const nq = Match.norm(f.q);
        rows = rows.filter(r => Match.norm(`${r.title} ${r.description} ${r.place} ${catName(r.category)}`).includes(nq));
      }
      rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      count.textContent = `${rows.length} ${t('results')}`;
      results.innerHTML = rows.length
        ? rows.map(r => reportCard(r)).join('')
        : emptyState('search', t('no_results'), `<a class="btn btn-teal btn-sm" href="#/report">${t('cta_btn')}</a>`);

      map.eachLayer(l => { if(l instanceof L.Marker) map.removeLayer(l); });
      rows.forEach(r => {
        const c = approxCoords(r);
        if(c){
          L.marker(c, {icon: pin(r.kind)}).addTo(map).bindPopup(popupFor(r));
          L.circle(c, {radius: 420, color: '#12433f', weight: 1, opacity: .35, fillColor: '#12433f', fillOpacity: .05}).addTo(map);
        }
      });
      fitOrKeep(map, rows);
      list.innerHTML = rows.length ? rows.slice(0, 20).map(r => `
        <button class="map-item" data-id="${r.id}">
          <img src="${photoOf(r)}" alt="" />
          <span><span class="t">${esc(LANG === 'ar' ? r.title : (r.titleEn || r.title))}</span>
          <span class="m">${esc(areaName(r.area))} · ${fmtDate(r.date)}</span></span>
        </button>`).join('') : `<p class="hint" style="padding:14px">${t('no_results')}</p>`;
      $$('.map-item', list).forEach(btn => btn.addEventListener('click', () => {
        const r = rows.find(x => x.id === btn.dataset.id);
        const c = approxCoords(r);
        if(c) map.setView(c, 14, {animate: true});
      }));
      observeReveals();
    };

    $('#fq').addEventListener('input', debounce(apply, 220));
    ['#fcat', '#farea', '#fdate'].forEach(sel => $(sel).addEventListener('change', apply));
    $$('.chip[data-kind]').forEach(chip => chip.addEventListener('click', () => {
      $$('.chip[data-kind]').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      kind = chip.dataset.kind;
      apply();
    }));
    $('#resetFilters').addEventListener('click', () => {
      $('#fq').value = ''; $('#fcat').value = ''; $('#farea').value = ''; $('#fdate').value = '';
      kind = 'all';
      $$('.chip[data-kind]').forEach(c => c.classList.toggle('active', c.dataset.kind === 'all'));
      apply();
    });
    apply();
  }
};

function debounce(fn, ms){
  let h;
  return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); };
}

/* ----- how it works ----- */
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
          <div class="split-media reveal"><img src="./assets/img/found-scene.jpg" alt="إيدين بتمسك محفظة اتلقت" /></div>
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
            <div class="notice" style="margin-top:18px">${icon('spark')}<span>${t('match_b5')}</span></div>
          </div>
        </div>
      </div>
    </section>`;
  }
};

/* ----- about ----- */
views.about = {
  title: 'عن المنصة | دَوَّر',
  render(){
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 40px)">
      <div class="wrap">
        <span class="eyebrow">${LANG === 'ar' ? 'عن المنصة' : 'About'}</span>
        <h1 class="h1" style="font-size:clamp(30px,4.6vw,52px);max-width:20ch">${LANG === 'ar' ? 'فكرة بسيطة: الغرض يرجع لصاحبه بأمان.' : 'A simple idea: things go back to their owners, safely.'}</h1>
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
              <li>${icon('shield')}<span>${LANG === 'ar' ? 'متسلمش الغرض قبل ما تمسح كود التسليم.' : 'Do not hand it over before the QR handover scan.'}</span></li>
              <li>${icon('lock')}<span>${LANG === 'ar' ? 'متشاركش رقمك أو بياناتك البنكية في المحادثة.' : 'Never share your number or bank details in the chat.'}</span></li>
              <li>${icon('heart')}<span>${LANG === 'ar' ? 'لو الغرض فيه ورق رسمي، سلّمه في قسم شرطة لو حسّيت بأي شك.' : 'For official documents, hand over at a police station if anything feels off.'}</span></li>
            </ul>
          </div>
        </div>

        <div class="card reveal" style="padding:26px;margin-top:22px">
          <h3 class="h3">${LANG === 'ar' ? 'عن البنية التقنية' : 'Under the hood'}</h3>
          <p style="color:var(--muted);margin-top:8px">${LANG === 'ar'
            ? 'دَوَّر مبني كموقع ثابت سريع بدون أي خدمة مدفوعة: خريطة OpenStreetMap عبر Leaflet، توليد وقراءة QR داخل المتصفح، وتخزين محلي في IndexedDB على جهازك. مفيش مفاتيح API ولا حسابات مدفوعة، ومفيش بيانات بتطلع من جهازك.'
            : 'Dawwer is a fast static site with no paid services: OpenStreetMap through Leaflet, QR generation and scanning in the browser, and local storage in IndexedDB on your device. No API keys, no paid accounts, and nothing leaves your device.'}</p>
          <p style="margin-top:12px"><span class="demo-note">${icon('lock')} ${t('demo_banner')}</span></p>
        </div>
      </div>
    </section>`;
  }
};

/* ---------- router ---------- */
function parseHash(){
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const query = {};
  if(qs) qs.split('&').forEach(pair => {
    const [k, v] = pair.split('=');
    if(k) query[decodeURIComponent(k)] = decodeURIComponent(v || '');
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
  if(!('IntersectionObserver' in window)){ items.forEach(i => i.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => { if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); } });
  }, {rootMargin: '0px 0px -8% 0px', threshold: 0.08});
  items.forEach(i => io.observe(i));
}

function render(){
  clearMaps();
  if(state.scanning && state.scanning.stop) state.scanning.stop();
  state.scanning = null;

  const route = parseHash();
  state.route = route;
  const nav = $('#nav');
  if(nav) nav.classList.toggle('solid', route.name !== 'home' || window.scrollY > 40);
  const view = views[route.name] || views.notFound || views.home;
  document.title = view.title || 'دَوَّر';
  const main = $('#main');
  main.innerHTML = view.render() + footerHTML();
  window.scrollTo({top: 0, behavior: 'instant' in window ? 'instant' : 'auto'});
  setActiveNav(route.name);
  updateBadges();
  observeReveals();
  if(view.after) view.after();
}

function updateBadges(){
  const n = unreadCount();
  const badge = $('#msgBadge');
  if(!badge) return;
  badge.hidden = n === 0;
  badge.textContent = n > 9 ? '9+' : n;
}

/* older local data may hold a plain answer; convert it to a hash in place */
async function migrateAnswers(){
  let touched = false;
  for(const r of state.reports){
    if(!Array.isArray(r.securityQuestions)) continue;
    let changed = false;
    for(const q of r.securityQuestions){
      if(q.a){
        if(!q.aHash && typeof hashAnswer === 'function') q.aHash = await hashAnswer(q.a);
        delete q.a;
        changed = true;
      }
    }
    if(changed){ await DB.put('reports', r); touched = true; }
  }
  if(touched) await loadAll();
}

async function loadAll(){
  state.reports = await DB.all('reports');
  state.threads = await DB.all('threads');
  state.reports.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  state.lastMsg = {};
  for(const th of state.threads){
    const msgs = await DB.msgsByThread(th.id);
    state.lastMsg[th.id] = msgs[msgs.length - 1] || null;
  }
}

async function refresh(){
  await loadAll();
  render();
}

/* ---------- language ---------- */
async function setLang(lang){
  state.lang = lang;
  LANG = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('#langBtn').textContent = lang === 'ar' ? 'EN' : 'ع';
  await DB.kvSet('lang', lang);
  render();
}

/* ---------- boot ---------- */
async function boot(){
  await DB.open();
  state.profile = await DB.kvGet('profile', null);
  if(!state.profile){
    state.profile = {name: '', alias: LANG === 'ar' ? 'مستخدم دَوَّر' : 'Dawwer user', area: 'mohandessin', notify: false};
    await DB.kvSet('profile', state.profile);
  }
  const savedLang = await DB.kvGet('lang', 'ar');
  state.lang = savedLang; LANG = savedLang;
  document.documentElement.lang = savedLang;
  document.documentElement.dir = savedLang === 'ar' ? 'rtl' : 'ltr';
  $('#langBtn').textContent = savedLang === 'ar' ? 'EN' : 'ع';

  await SEED.seedIfEmpty();
  await loadAll();
  await migrateAnswers();

  window.addEventListener('hashchange', render);
  $('#langBtn').addEventListener('click', () => setLang(state.lang === 'ar' ? 'en' : 'ar'));
  window.addEventListener('scroll', () => {
    const r = parseHash();
    $('#nav').classList.toggle('solid', r.name !== 'home' || window.scrollY > 40);
  }, {passive: true});
  $('#nav').classList.toggle('solid', window.scrollY > 40);
  render();
}

document.addEventListener('DOMContentLoaded', boot);
