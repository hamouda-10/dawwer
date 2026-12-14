/* ============ DAWWER — report, item, matches, verification ============ */

/* ----- helpers for form state ----- */
function todayISO(){ return new Date().toISOString().slice(0, 10); }
function newDraft(kind){
  return {
    kind: kind || 'lost', category: '', title: '', description: '', color: '',
    date: todayISO(), place: '', area: 'mohandessin', lat: null, lng: null,
    photos: [], questions: [{q:'', a:''}, {q:'', a:''}], step: 1
  };
}
/* ownership answers are never stored in clear text: only a SHA-256 of the
   normalised answer is kept, on this device */
async function hashAnswer(text){
  const norm = Match.norm(text);
  if(!norm) return '';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function verifyAnswer(input, q){
  if(!q || !q.aHash) return false;
  const h = await hashAnswer(input);
  return !!h && h === q.aHash;
}

/* ================= REPORT ================= */
views.report = {
  title: 'أضف بلاغ | دَوَّر',
  render(){
    const kind = state.route.query.kind;
    if(!state.draft || (kind && state.draft.kind !== kind && !state.draft.touched)) state.draft = newDraft(kind);
    if(!state.draft) state.draft = newDraft(kind);
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap" style="max-width:920px">
        <span class="eyebrow">${LANG === 'ar' ? 'بلاغ جديد' : 'New report'}</span>
        <h1 class="h1" style="font-size:clamp(28px,4vw,44px)">${t('report_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('report_lead')}</p>
        <div id="reportForm" style="margin-top:26px"></div>
      </div>
    </section>`;
  },
  after(){
    const d = state.draft;
    const host = $('#reportForm');

    const paint = () => {
      const step = d.step;
      host.innerHTML = `
      <div class="progress">${[1,2,3,4].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
      <div class="form-card">
        <div class="form-step-title">
          <span class="n">${step}</span>
          <div>
            <b style="font-size:16px">${t('step')} ${step} ${t('of')} 4</b>
            <div class="hint">${[t('q_kind'), t('q_cat'), t('q_place'), t('q_secure')][step-1]}</div>
          </div>
        </div>
        ${step === 1 ? stepKind() : step === 2 ? stepDetails() : step === 3 ? stepPlace() : stepExtra()}
        <div class="form-actions">
          <button class="btn btn-ghost" id="backBtn" ${step === 1 ? 'disabled style="opacity:.45"' : ''}>${t('back')}</button>
          ${step < 4
            ? `<button class="btn btn-primary" id="nextBtn">${t('next')} ${icon('arrow')}</button>`
            : `<button class="btn btn-primary" id="submitBtn">${icon('check')} ${t('submit')}</button>`}
        </div>
      </div>`;
      bind();
      if(step === 3) initPicker();
    };

    const stepKind = () => `
      <div class="kind-pick">
        <button type="button" class="kind-card ${d.kind === 'lost' ? 'sel' : ''}" data-kind="lost">
          <div class="step-ic">${icon('search')}</div>
          <b>${t('kind_lost_t')}</b><span>${t('kind_lost_d')}</span>
        </button>
        <button type="button" class="kind-card ${d.kind === 'found' ? 'sel' : ''}" data-kind="found">
          <div class="step-ic">${icon('heart')}</div>
          <b>${t('kind_found_t')}</b><span>${t('kind_found_d')}</span>
        </button>
      </div>`;

    const stepDetails = () => `
      <label class="fl">${t('q_cat')}</label>
      <div class="cat-grid">
        ${CATS.map(c => `<button type="button" class="cat-btn ${d.category === c.id ? 'sel' : ''}" data-cat="${c.id}">${icon(c.icon)}${c[LANG]}</button>`).join('')}
      </div>
      <div style="margin-top:18px">
        <label class="fl" for="rTitle">${t('q_title')}</label>
        <input class="input" id="rTitle" value="${esc(d.title)}" placeholder="${t('ph_title')}" maxlength="90" />
      </div>
      <div style="margin-top:16px">
        <label class="fl" for="rDesc">${t('q_desc')}</label>
        <textarea class="textarea" id="rDesc" placeholder="${t('ph_desc')}" maxlength="600">${esc(d.description)}</textarea>
      </div>
      <div class="field-row" style="margin-top:16px">
        <div>
          <label class="fl" for="rDate">${t('q_date')}</label>
          <input class="input" id="rDate" type="date" value="${d.date}" max="${todayISO()}" />
        </div>
        <div>
          <label class="fl" for="rColor">${LANG === 'ar' ? 'اللون المميز' : 'Distinctive colour'}</label>
          <input class="input" id="rColor" value="${esc(d.color)}" placeholder="${LANG === 'ar' ? 'بني، أسود، أحمر…' : 'brown, black, red…'}" maxlength="30" />
        </div>
      </div>`;

    const stepPlace = () => `
      <div class="field-row">
        <div>
          <label class="fl" for="rPlace">${t('q_place')}</label>
          <input class="input" id="rPlace" value="${esc(d.place)}" placeholder="${t('ph_place')}" maxlength="120" />
        </div>
        <div>
          <label class="fl" for="rArea">${t('q_area')}</label>
          <select class="select" id="rArea">
            ${AREAS.map(a => `<option value="${a.id}" ${d.area === a.id ? 'selected' : ''}>${a[LANG]}</option>`).join('')}
          </select>
        </div>
      </div>
      <div style="margin-top:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:10px;flex-wrap:wrap">
          <label class="fl" style="margin:0">${LANG === 'ar' ? 'حدد المكان على الخريطة' : 'Pick the spot on the map'}</label>
          <button type="button" class="btn btn-ghost btn-sm" id="geoBtn">${icon('pin')} ${LANG === 'ar' ? 'استخدم موقعي الحالي' : 'Use my location'}</button>
        </div>
        <div id="picker" style="height:320px;border-radius:14px;overflow:hidden;border:1px solid var(--line)"></div>
        <p class="hint" id="pickerHint">${LANG === 'ar' ? 'اضغط على الخريطة لتحديد مكان الغرض بدقة.' : 'Tap the map to pin the exact spot.'}</p>
      </div>`;

    const stepExtra = () => `
      <label class="fl">${t('q_photos')}</label>
      <label class="dropzone" for="rPhotos" style="display:block">
        ${icon('camera')}
        <div style="font-weight:700;margin-top:6px">${t('photo_btn')}</div>
        <div class="hint">${t('photo_hint')}</div>
      </label>
      <input id="rPhotos" type="file" accept="image/*" multiple style="display:none" />
      <div class="thumbs" id="rThumbs"></div>
      <div style="margin-top:24px">
        <label class="fl">${t('q_secure')}</label>
        <p class="hint" style="margin-bottom:10px">${t('q_secure_hint')}</p>
        <div class="field-row">
          <div><input class="input" id="q1" placeholder="${t('ph_q')}" value="${esc(d.questions[0].q)}" maxlength="90" /></div>
          <div><input class="input" id="a1" placeholder="${t('ph_a')}" value="${esc(d.questions[0].a)}" maxlength="90" /></div>
        </div>
        <div class="field-row" style="margin-top:10px">
          <div><input class="input" id="q2" placeholder="${t('q2')}" value="${esc(d.questions[1].q)}" maxlength="90" /></div>
          <div><input class="input" id="a2" placeholder="${t('a2')}" value="${esc(d.questions[1].a)}" maxlength="90" /></div>
        </div>
      </div>
      <div class="notice" style="margin-top:18px">${icon('lock')}<span>${t('demo_banner')}</span></div>`;

    const readStep = () => {
      if(d.step === 2){
        d.title = $('#rTitle').value.trim();
        d.description = $('#rDesc').value.trim();
        d.date = $('#rDate').value || todayISO();
        d.color = $('#rColor').value.trim();
      }
      if(d.step === 3){
        d.place = $('#rPlace').value.trim();
        d.area = $('#rArea').value;
        if(d.lat == null){ const a = areaById(d.area); if(a){ d.lat = a.lat; d.lng = a.lng; } }
      }
      if(d.step === 4){
        d.questions[0] = {q: $('#q1').value.trim(), a: $('#a1').value.trim()};
        d.questions[1] = {q: $('#q2').value.trim(), a: $('#a2').value.trim()};
      }
    };

    const validStep = () => {
      if(d.step === 2) return d.category && d.title.length >= 4 && d.description.length >= 10;
      if(d.step === 3) return d.place.length >= 3;
      if(d.step === 4){
        const qs = d.questions.filter(q => q.q && q.a);
        return qs.length >= 1;
      }
      return true;
    };

    const paintThumbs = () => {
      const box = $('#rThumbs');
      if(!box) return;
      box.innerHTML = d.photos.map((p, i) => `
        <div class="thumb"><img src="${p}" alt="" /><button type="button" data-i="${i}" aria-label="remove">×</button></div>`).join('');
      $$('.thumb button', box).forEach(b => b.addEventListener('click', () => {
        d.photos.splice(parseInt(b.dataset.i, 10), 1);
        paintThumbs();
      }));
    };

    const initPicker = () => {
      const a = areaById(d.area) || {lat: 30.0444, lng: 31.2357};
      const start = d.lat != null ? [d.lat, d.lng] : [a.lat, a.lng];
      const map = baseMap($('#picker'), start, d.lat != null ? 15 : 12);
      const marker = L.marker(start, {icon: pin(d.kind), draggable: true}).addTo(map);
      const setPoint = (lat, lng) => {
        d.lat = Math.round(lat * 1e5) / 1e5;
        d.lng = Math.round(lng * 1e5) / 1e5;
        marker.setLatLng([d.lat, d.lng]);
        $('#pickerHint').textContent = `${d.lat}, ${d.lng}`;
      };
      if(d.lat == null) setPoint(start[0], start[1]);
      map.on('click', e => setPoint(e.latlng.lat, e.latlng.lng));
      marker.on('dragend', () => setPoint(marker.getLatLng().lat, marker.getLatLng().lng));
      $('#geoBtn').addEventListener('click', () => {
        if(!navigator.geolocation){ toast(LANG === 'ar' ? 'المتصفح مش بيدعم تحديد الموقع' : 'Geolocation is unavailable'); return; }
        navigator.geolocation.getCurrentPosition(pos => {
          const {latitude, longitude} = pos.coords;
          map.setView([latitude, longitude], 16);
          setPoint(latitude, longitude);
          toast(LANG === 'ar' ? 'تم تحديد موقعك' : 'Location set');
        }, () => toast(LANG === 'ar' ? 'مقدرناش نوصل لموقعك' : 'Could not read your location'), {timeout: 8000});
      });
    };

    const bind = () => {
      $$('.kind-card').forEach(b => b.addEventListener('click', () => { d.kind = b.dataset.kind; d.touched = true; paint(); }));
      $$('.cat-btn').forEach(b => b.addEventListener('click', () => { d.category = b.dataset.cat; paint(); }));
      const next = $('#nextBtn');
      if(next) next.addEventListener('click', () => {
        readStep();
        if(!validStep()){ toast(t('err_required')); return; }
        d.step = Math.min(4, d.step + 1);
        paint();
      });
      const back = $('#backBtn');
      if(back) back.addEventListener('click', () => { readStep(); d.step = Math.max(1, d.step - 1); paint(); });
      const file = $('#rPhotos');
      if(file) file.addEventListener('change', async () => {
        const files = Array.from(file.files || []).slice(0, 4 - d.photos.length);
        for(const f of files) d.photos.push(await compressImage(f));
        paintThumbs();
      });
      if(d.step === 4) paintThumbs();
      const submit = $('#submitBtn');
      if(submit) submit.addEventListener('click', async () => {
        readStep();
        if(!validStep()){ toast(t('err_q')); return; }
        submit.disabled = true;
        const secureQs = [];
        for(const q of d.questions){
          if(q.q && q.a) secureQs.push({q: q.q, qEn: q.q, aHash: await hashAnswer(q.a)});
        }
        const report = {
          id: uid('r'), kind: d.kind, category: d.category, mine: true,
          title: d.title, description: d.description, color: d.color,
          place: d.place, area: d.area, lat: d.lat, lng: d.lng, date: d.date,
          photos: d.photos.slice(), ownerName: state.profile.name || (LANG === 'ar' ? 'أنت' : 'You'),
          ownerAlias: state.profile.alias, status: 'open', createdAt: nowISO(),
          code: 'DW-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
          securityQuestions: secureQs
        };
        await DB.put('reports', report);
        await loadAll();
        const matches = Match.find(report, state.reports, {limit: 4});
        state.draft = null;
        showSuccess(report, matches);
      });
    };

    const showSuccess = (report, matches) => {
      host.innerHTML = `
      <div class="form-card" style="text-align:center">
        <div style="width:64px;height:64px;border-radius:50%;background:#e6f1ea;color:#245c46;display:grid;place-items:center;margin:0 auto 14px">${icon('check')}</div>
        <h2 class="h2" style="font-size:26px">${t('success_title')}</h2>
        <p class="hint" style="margin-top:6px">${t('success_lead')}</p>
        <div class="qr-code" style="margin:12px auto 6px;letter-spacing:.18em">${report.code}</div>
        <div style="margin-top:22px;text-align:start">
          <b style="font-size:15px">${matches.length ? t('success_matches') : t('success_none')}</b>
          <div class="grid" style="margin-top:14px;gap:10px">
            ${matches.map(m => `
              <a class="row-card" href="#/match/${report.id}/${m.other.id}">
                <img src="${photoOf(m.other)}" alt="" />
                <div class="body">
                  <span class="title">${esc(LANG === 'ar' ? m.other.title : (m.other.titleEn || m.other.title))}</span>
                  <span class="sub">${esc(areaName(m.other.area))} · ${m.km != null ? m.km + ' ' + (LANG === 'ar' ? 'كم' : 'km') : ''}</span>
                </div>
                <span class="pill pill-gold">${m.score}%</span>
              </a>`).join('')}
          </div>
        </div>
        <div style="display:flex;gap:10px;justify-content:center;margin-top:26px;flex-wrap:wrap">
          <a class="btn btn-primary" href="#/matches">${t('go_matches')}</a>
          <a class="btn btn-ghost" href="#/my">${t('nav_my')}</a>
          <a class="btn btn-ghost" href="#/">${t('go_home')}</a>
        </div>
      </div>`;
    };

    paint();
  }
};

function compressImage(file, max = 1100, quality = 0.78){
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(reader.result);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ================= ITEM ================= */
views.item = {
  title: 'تفاصيل البلاغ | دَوَّر',
  render(){
    const r = state.reports.find(x => x.id === state.route.params[0]);
    if(!r) return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('search', t('item_not_found'), `<a class="btn btn-teal btn-sm" href="#/explore">${t('nav_explore')}</a>`)}</div></section>`;
    const mine = r.mine;
    const matches = mine ? Match.find(r, state.reports, {limit: 3}) : [];
    const myCandidates = !mine && r.kind === 'found' ? myReports().filter(x => x.kind === 'lost') : [];
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 28px)">
      <div class="wrap">
        <a href="#/explore" class="btn btn-ghost btn-sm" style="margin-bottom:18px">${icon('arrow')} ${t('nav_explore')}</a>
        <div class="split" style="align-items:start">
          <div class="split-media reveal" style="border-radius:var(--r-lg)">
            <img src="${photoOf(r)}" alt="${esc(r.title)}" />
            <span class="tag">${icon(r.kind === 'lost' ? 'search' : 'heart')} ${r.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
          </div>
          <div class="reveal">
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
              <span class="pill pill-neutral">${catName(r.category)}</span>
              ${statusPill(r)}
              <span class="pill pill-neutral">${r.code || ''}</span>
            </div>
            <h1 class="h2">${esc(LANG === 'ar' ? r.title : (r.titleEn || r.title))}</h1>
            <p class="lead" style="margin-top:12px">${esc(LANG === 'ar' ? r.description : (r.descriptionEn || r.description))}</p>
            <div class="card" style="padding:16px;margin-top:20px;display:grid;gap:10px">
              <div style="display:flex;gap:9px;align-items:center;font-size:14px">${icon('pin')} <span>${esc(areaName(r.area))} · ${LANG === 'ar' ? 'موقع تقريبي على الخريطة' : 'approximate map location'}</span></div>
              ${mine ? `<div style="display:flex;gap:9px;align-items:center;font-size:14px">${icon('route')} <span>${esc(LANG === 'ar' ? r.place : (r.placeEn || r.place))}</span></div>` : ''}
              <div style="display:flex;gap:9px;align-items:center;font-size:14px">${icon('clock')} <span>${fmtDate(r.date)} · ${timeAgo(r.createdAt)}</span></div>
              <div style="display:flex;gap:9px;align-items:center;font-size:14px">${icon('user')} <span>${esc(r.ownerAlias || r.ownerName || '')}</span></div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:20px">
              ${mine
                ? `<a class="btn btn-primary" href="#/matches">${icon('route')} ${t('go_matches')}</a>`
                : (myCandidates.length
                    ? `<a class="btn btn-primary" href="#/verify/${myCandidates[0].id}/${r.id}">${icon('shield')} ${t('verify')}</a>`
                    : `<a class="btn btn-primary" href="#/report?kind=lost">${icon('plus')} ${t('cta_lost')}</a>`)}
              <button class="btn btn-ghost" id="shareBtn">${icon('copy')} ${t('share_wa')}</button>
            </div>
            ${!mine && !myCandidates.length ? `<p class="hint" style="margin-top:12px">${LANG === 'ar' ? 'سجّل بلاغ فقد بالأول عشان تقدر تثبت إن الغرض بتاعك.' : 'File a lost report first so you can prove the item is yours.'}</p>` : ''}
          </div>
        </div>

        <div id="itemMap" style="height:320px;border-radius:var(--r-lg);overflow:hidden;border:1px solid var(--line);margin-top:26px" class="reveal"></div>

        ${mine && matches.length ? `
          <h2 class="h3" style="margin:34px 0 14px">${t('matches_title')}</h2>
          <div class="grid grid-3">${matches.map(m => reportCard(m.other, {match: m})).join('')}</div>` : ''}
      </div>
    </section>`;
  },
  after(){
    const r = state.reports.find(x => x.id === state.route.params[0]);
    if(!r) return;
    const c = approxCoords(r);
    if(c){
      const map = baseMap($('#itemMap'), c, 15);
      L.marker(c, {icon: pin(r.kind)}).addTo(map).bindPopup(popupFor(r)).openPopup();
      L.circle(c, {radius: 420, color: '#12433f', weight: 1, opacity: .35, fillColor: '#12433f', fillOpacity: .06}).addTo(map);
    }
    const share = $('#shareBtn');
    if(share) share.addEventListener('click', async () => {
      const url = location.href.split('#')[0] + `#/item/${r.id}`;
      const text = `${r.title} — ${areaName(r.area)}`;
      try {
        if(navigator.share) await navigator.share({title: 'دَوَّر', text, url});
        else { await navigator.clipboard.writeText(`${text}\n${url}`); toast(t('copied')); }
      } catch(e){ /* dismissed */ }
    });
  }
};

/* ================= MATCHES ================= */
views.matches = {
  title: 'المطابقات | دَوَّر',
  render(){
    const mine = myReports().filter(r => r.status !== 'closed');
    const groups = mine.map(r => ({report: r, matches: Match.find(r, state.reports, {limit: 6})}))
      .filter(g => g.matches.length);
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap" style="max-width:1000px">
        <span class="eyebrow">${LANG === 'ar' ? 'ذكاء المطابقة' : 'Smart matching'}</span>
        <h1 class="h1" style="font-size:clamp(28px,4vw,44px)">${t('matches_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('matches_lead')}</p>
        ${groups.length ? groups.map(g => `
          <div style="margin-top:34px">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
              <span class="pill pill-neutral">${t('for_report')}</span>
              <a href="#/item/${g.report.id}" style="font-weight:800;font-size:16px">${esc(g.report.title)}</a>
              <span class="hint">${esc(areaName(g.report.area))}</span>
            </div>
            <div class="grid" style="gap:14px">
              ${g.matches.map(m => `
                <div class="match-row reveal">
                  <a class="mr-media" href="#/match/${g.report.id}/${m.other.id}">
                    <img src="${photoOf(m.other)}" alt="" />
                    <span class="rc-score" style="inset-inline-end:10px;top:10px;position:absolute">${m.score}%</span>
                  </a>
                  <div class="mr-body">
                    <div class="mr-top">
                      <span class="pill ${m.other.kind === 'lost' ? 'pill-lost' : 'pill-found'}">${m.other.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
                      <span class="pill pill-neutral">${catName(m.other.category)}</span>
                      <span class="hint">${esc(areaName(m.other.area))}</span>
                    </div>
                    <a class="mr-title" href="#/match/${g.report.id}/${m.other.id}">${esc(LANG === 'ar' ? m.other.title : (m.other.titleEn || m.other.title))}</a>
                    <ul class="mr-reasons">${m.reasons.map(x => `<li>${icon('check')}<span>${esc(x)}</span></li>`).join('')}</ul>
                    <div class="mr-actions">
                      <a class="btn btn-primary btn-sm" href="#/verify/${g.report.id}/${m.other.id}">${icon('shield')} ${t('verify')}</a>
                      <a class="btn btn-ghost btn-sm" href="#/match/${g.report.id}/${m.other.id}">${t('view')}</a>
                    </div>
                  </div>
                </div>`).join('')}
            </div>
          </div>`).join('')
        : emptyState('route', t('no_matches'), `<a class="btn btn-teal btn-sm" href="#/report">${t('cta_btn')}</a>`)}
      </div>
    </section>`;
  }
};

/* ================= MATCH DETAIL ================= */
views.match = {
  title: 'مطابقة | دَوَّر',
  render(){
    const a = state.reports.find(x => x.id === state.route.params[0]);
    const b = state.reports.find(x => x.id === state.route.params[1]);
    if(!a || !b) return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('search', t('item_not_found'))}</div></section>`;
    const m = Match.pair(a, b);
    const side = (r) => `
      <div class="match-side">
        <img src="${photoOf(r)}" alt="" />
        <div class="b">
          <span class="pill ${r.kind === 'lost' ? 'pill-lost' : 'pill-found'}">${r.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
          <b style="display:block;margin-top:8px;font-size:16px">${esc(LANG === 'ar' ? r.title : (r.titleEn || r.title))}</b>
          <span class="hint">${esc(areaName(r.area))} · ${fmtDate(r.date)}</span>
        </div>
      </div>`;
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 30px)">
      <div class="wrap" style="max-width:1000px">
        <a href="#/matches" class="btn btn-ghost btn-sm" style="margin-bottom:18px">${icon('arrow')} ${t('matches_title')}</a>
        <div class="match-head">
          ${side(a)}
          <div class="score-ring" style="--p:${m.score}"><b>${m.score}%</b></div>
          ${side(b)}
        </div>
        <div class="card" style="padding:22px;margin-top:22px">
          <h3 class="h3">${t('score')}</h3>
          <div class="breakdown">
            ${[['bd_cat','cat'],['bd_text','text'],['bd_dist','dist'],['bd_time','time']].map(([k, key]) => `
              <div class="bd-row"><span>${t(k)}</span><span class="bar"><i style="width:${m.parts[key]}%"></i></span><b>${m.parts[key]}%</b></div>`).join('')}
          </div>
          <ul class="reasons">${m.reasons.map(x => `<li>${icon('check')}<span>${esc(x)}</span></li>`).join('')}</ul>
          <div class="notice" style="margin-top:16px">${icon('spark')}<span>${t('match_b5')}</span></div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:20px">
            <a class="btn btn-primary" href="#/verify/${a.id}/${b.id}">${icon('shield')} ${t('verify')}</a>
            <a class="btn btn-ghost" href="#/item/${b.id}">${t('view')}</a>
          </div>
        </div>
      </div>
    </section>`;
  }
};

/* ================= VERIFY ================= */
views.verify = {
  title: 'إثبات الملكية | دَوَّر',
  render(){
    const a = state.reports.find(x => x.id === state.route.params[0]);
    const b = state.reports.find(x => x.id === state.route.params[1]);
    if(!a || !b) return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('search', t('item_not_found'))}</div></section>`;
    const qs = (b.securityQuestions || []).filter(q => q.q);
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 30px)">
      <div class="wrap" style="max-width:760px">
        <span class="eyebrow">${LANG === 'ar' ? 'الخطوة الأهم' : 'The key step'}</span>
        <h1 class="h1" style="font-size:clamp(26px,3.6vw,40px)">${t('verify_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('verify_lead')}</p>
        <div class="form-card" style="margin-top:24px">
          <div style="display:flex;gap:12px;align-items:center;margin-bottom:18px">
            <img src="${photoOf(b)}" alt="" style="width:74px;height:74px;border-radius:12px;object-fit:cover" />
            <div>
              <b style="font-size:15.5px">${esc(LANG === 'ar' ? b.title : (b.titleEn || b.title))}</b>
              <div class="hint">${esc(areaName(b.area))} · ${fmtDate(b.date)}</div>
            </div>
          </div>
          ${qs.length ? qs.map((q, i) => `
            <div style="margin-bottom:14px">
              <label class="fl">${esc(LANG === 'ar' ? q.q : (q.qEn || q.q))}</label>
              <input class="input" data-q="${i}" placeholder="${t('answer_ph')}" />
            </div>`).join('') : `<div class="notice">${icon('shield')}<span>${LANG === 'ar' ? 'اللي لاقى الغرض مسجلش أسئلة. تقدر تتواصل مباشرة.' : 'The finder set no questions. You can message directly.'}</span></div>`}
          <button class="btn btn-primary btn-block" id="verifyBtn" style="margin-top:8px">${icon('shield')} ${t('verify_btn')}</button>
          <p class="hint" id="verifyMsg" style="margin-top:12px"></p>
        </div>
      </div>
    </section>`;
  },
  after(){
    const a = state.reports.find(x => x.id === state.route.params[0]);
    const b = state.reports.find(x => x.id === state.route.params[1]);
    if(!a || !b) return;
    const qs = (b.securityQuestions || []).filter(q => q.q);
    $('#verifyBtn').addEventListener('click', async () => {
      const inputs = $$('input[data-q]');
      let ok = true;
      for(const inp of inputs){
        const q = qs[parseInt(inp.dataset.q, 10)];
        if(!(await verifyAnswer(inp.value, q))){ ok = false; break; }
      }
      if(!ok){
        $('#verifyMsg').innerHTML = `<span style="color:var(--rust);font-weight:700">${t('verify_fail')}</span>`;
        return;
      }
      $('#verifyBtn').disabled = true;
      const thread = await openThread(a, b);
      $('#verifyMsg').innerHTML = `<span style="color:var(--green);font-weight:700">${t('verify_ok')}</span>`;
      toast(t('verify_ok'));
      location.hash = `#/thread/${thread.id}`;
    });
  }
};

async function openThread(a, b){
  const existing = state.threads.find(th =>
    (th.reportId === a.id && th.otherId === b.id) || (th.reportId === b.id && th.otherId === a.id));
  if(existing) return existing;
  const m = Match.score(a, b);
  const thread = {
    id: uid('th'), reportId: a.id, otherId: b.id, score: m.score,
    createdAt: nowISO(), lastMessageAt: nowISO(), unread: 0, status: 'open',
    handoverCode: 'DWR-' + Math.floor(1000 + Math.random() * 9000),
    otherAlias: b.ownerAlias || b.ownerName || '—'
  };
  await DB.put('threads', thread);
  await DB.put('messages', {id: uid('m'), threadId: thread.id, from: 'sys', text: LANG === 'ar' ? 'محادثة تجريبية على الجهاز — اتفتحت بعد التحقق من الملكية' : 'Demo chat on this device — opened after ownership was verified', at: nowISO()});
  await loadAll();
  return thread;
}
