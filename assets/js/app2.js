/* ============ DAWWER — report flow, item page, matches, ownership claim ============ */

function todayISO(){ return new Date().toISOString().slice(0, 10); }
function newDraft(kind){
  return {
    kind: kind || 'lost', category: '', title: '', description: '', color: '',
    date: todayISO(), place: '', gov: '', city: '', village: '', lat: null, lng: null,
    photos: [], questions: [{q: '', a: ''}, {q: '', a: ''}], step: 1
  };
}

/* ---------------- report form ---------------- */
views.report = {
  title: 'أضف بلاغ | دَوَّر',
  render(){
    if (!Store.user) {
      return `<section class="section" style="padding-top:calc(var(--nav-h) + 40px)">
        <div class="wrap" style="max-width:620px">
          <div class="form-card" style="text-align:center">
            <div style="width:64px;height:64px;border-radius:50%;background:#fbf1d9;color:#8a6212;display:grid;place-items:center;margin:0 auto 14px">${icon('lock')}</div>
            <h2 class="h2" style="font-size:26px">${t('login_required_report')}</h2>
            <div style="display:flex;gap:10px;justify-content:center;margin-top:20px;flex-wrap:wrap">
              <a class="btn btn-primary" href="#/register?next=${encodeURIComponent('#/report')}">${t('auth_register_btn')}</a>
              <a class="btn btn-ghost" href="#/login?next=${encodeURIComponent('#/report')}">${t('nav_login')}</a>
            </div>
          </div>
        </div>
      </section>`;
    }
    const kind = state.route.query.kind;
    if (!state.draft || (kind && state.draft.kind !== kind && !state.draft.touched)) state.draft = newDraft(kind);
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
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
    if (!host) return;

    const paint = () => {
      const step = d.step;
      host.innerHTML = `
      <div class="progress">${[1,2,3,4].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
      <div class="form-card">
        <div class="form-step-title">
          <span class="n">${step}</span>
          <div><b style="font-size:16px">${t('step')} ${step} ${t('of')} 4</b>
          <div class="hint">${[t('q_kind'), t('q_cat'), t('q_place'), t('q_secure')][step - 1]}</div></div>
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
      if (step === 3) initPicker();
    };

    const stepKind = () => `
      <div class="kind-pick">
        <button type="button" class="kind-card ${d.kind === 'lost' ? 'sel' : ''}" data-kind="lost">
          <div class="step-ic">${icon('search')}</div><b>${t('kind_lost_t')}</b><span>${t('kind_lost_d')}</span>
        </button>
        <button type="button" class="kind-card ${d.kind === 'found' ? 'sel' : ''}" data-kind="found">
          <div class="step-ic">${icon('heart')}</div><b>${t('kind_found_t')}</b><span>${t('kind_found_d')}</span>
        </button>
      </div>`;

    const stepDetails = () => `
      <label class="fl">${t('q_cat')}</label>
      <div class="cat-grid">
        ${CATS.map(c => `<button type="button" class="cat-btn ${d.category === c.id ? 'sel' : ''}" data-cat="${c.id}">${icon(c.icon)}${c[LANG]}</button>`).join('')}
      </div>
      <div style="margin-top:18px"><label class="fl" for="rTitle">${t('q_title')}</label>
        <input class="input" id="rTitle" value="${esc(d.title)}" placeholder="${t('ph_title')}" maxlength="90" /></div>
      <div style="margin-top:16px"><label class="fl" for="rDesc">${t('q_desc')}</label>
        <textarea class="textarea" id="rDesc" placeholder="${t('ph_desc')}" maxlength="900">${esc(d.description)}</textarea></div>
      <div class="field-row" style="margin-top:16px">
        <div><label class="fl" for="rDate">${t('q_date')}</label><input class="input" id="rDate" type="date" value="${d.date}" max="${todayISO()}" /></div>
        <div><label class="fl" for="rColor">${LANG === 'ar' ? 'اللون المميز' : 'Distinctive colour'}</label>
          <input class="input" id="rColor" value="${esc(d.color)}" placeholder="${LANG === 'ar' ? 'بني، أسود…' : 'brown, black…'}" maxlength="30" /></div>
      </div>`;

    const stepPlace = () => `
      <div class="field-row">
        <div><label class="fl">المحافظة</label><button id="rGov" data-value="${esc(d.gov || '')}"></button></div>
        <div><label class="fl">المدينة / المركز</label><button id="rCity" data-value="${esc(d.city || '')}"></button></div>
      </div>
      <div class="field-row" style="margin-top:14px">
        <div><label class="fl">القرية / الحي</label><button id="rVillage" data-value="${esc(d.village || '')}"></button></div>
        <div><label class="fl" for="rPlace">تفاصيل المكان</label>
          <input class="input" id="rPlace" value="${esc(d.place)}" placeholder="${t('ph_place')}" maxlength="140" /></div>
      </div>
      <div style="margin-top:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;gap:10px;flex-wrap:wrap">
          <label class="fl" style="margin:0">${LANG === 'ar' ? 'حدد المكان على الخريطة' : 'Pick the spot on the map'}</label>
          <button type="button" class="btn btn-ghost btn-sm" id="geoBtn">${icon('pin')} ${LANG === 'ar' ? 'استخدم موقعي' : 'Use my location'}</button>
        </div>
        <div id="picker" style="height:320px;border-radius:14px;overflow:hidden;border:1px solid var(--line)"></div>
        <p class="hint" id="pickerHint">${LANG === 'ar' ? 'المكان الدقيق بيظهر ليك بس، والناس بتشوف موقع تقريبي.' : 'The exact spot stays with you; the public sees an approximate pin.'}</p>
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
          <div><input class="input" id="q1" placeholder="${t('ph_q')}" value="${esc(d.questions[0].q)}" maxlength="120" /></div>
          <div><input class="input" id="a1" placeholder="${t('ph_a')}" value="${esc(d.questions[0].a)}" maxlength="120" /></div>
        </div>
        <div class="field-row" style="margin-top:10px">
          <div><input class="input" id="q2" placeholder="${t('q2')}" value="${esc(d.questions[1].q)}" maxlength="120" /></div>
          <div><input class="input" id="a2" placeholder="${t('a2')}" value="${esc(d.questions[1].a)}" maxlength="120" /></div>
        </div>
        <div class="notice" style="margin-top:14px">${icon('lock')}<span>${t('q_answer_note')}</span></div>
      </div>`;

    const readStep = () => {
      if (d.step === 2) {
        d.title = $('#rTitle').value.trim();
        d.description = $('#rDesc').value.trim();
        d.date = $('#rDate').value || todayISO();
        d.color = $('#rColor').value.trim();
      }
      if (d.step === 3) {
        d.place = $('#rPlace').value.trim();
        d.gov = ($('#rGov').dataset.value || '').trim();
        d.city = ($('#rCity').dataset.value || '').trim();
        d.village = ($('#rVillage').dataset.value || '').trim();
      }
      if (d.step === 4) {
        d.questions[0] = {q: $('#q1').value.trim(), a: $('#a1').value.trim()};
        d.questions[1] = {q: $('#q2').value.trim(), a: $('#a2').value.trim()};
      }
    };
    const validStep = () => {
      if (d.step === 2) return d.category && d.title.length >= 4 && d.description.length >= 10;
      if (d.step === 3) return d.gov.length >= 2 && d.city.length >= 2 && d.place.length >= 3;
      if (d.step === 4) return d.questions.some(q => q.q && q.a);
      return true;
    };
    const paintThumbs = () => {
      const box = $('#rThumbs');
      if (!box) return;
      box.innerHTML = d.photos.map((p, i) => `<div class="thumb"><img src="${p}" alt="" /><button type="button" data-i="${i}">×</button></div>`).join('');
      $$('.thumb button', box).forEach(b => b.addEventListener('click', () => { d.photos.splice(parseInt(b.dataset.i, 10), 1); paintThumbs(); }));
    };
    const initPicker = async () => {
      const start = d.lat != null ? [d.lat, d.lng] : [30.0444, 31.2357];
      const map = baseMap($('#picker'), start, d.lat != null ? 15 : 12);
      const marker = L.marker(start, {icon: pin(d.kind), draggable: true}).addTo(map);
      const setPoint = (lat, lng) => {
        d.lat = Math.round(lat * 1e5) / 1e5;
        d.lng = Math.round(lng * 1e5) / 1e5;
        marker.setLatLng([d.lat, d.lng]);
        $('#pickerHint').textContent = `${d.lat}, ${d.lng}`;
      };
      if (d.lat == null) setPoint(start[0], start[1]);
      map.on('click', e => setPoint(e.latlng.lat, e.latlng.lng));
      marker.on('dragend', () => setPoint(marker.getLatLng().lat, marker.getLatLng().lng));
      $('#geoBtn').addEventListener('click', () => {
        if (!navigator.geolocation) return toast(t('error_generic'));
        navigator.geolocation.getCurrentPosition(pos => {
          map.setView([pos.coords.latitude, pos.coords.longitude], 16);
          setPoint(pos.coords.latitude, pos.coords.longitude);
        }, () => toast(t('error_generic')), {timeout: 8000});
      });

      // ---- governorate → city → village (shared custom picker) ----
      if (window.DAWWER && DAWWER.geoPicker) {
        DAWWER.geoPicker({gov:'#rGov', city:'#rCity', village:'#rVillage', onChange(){ try { readStep(); } catch (e) {} }});
      }
    };

    const bind = () => {
      $$('.kind-card').forEach(b => b.addEventListener('click', () => { d.kind = b.dataset.kind; d.touched = true; paint(); }));
      $$('.cat-btn').forEach(b => b.addEventListener('click', () => { d.category = b.dataset.cat; paint(); }));
      const next = $('#nextBtn');
      if (next) next.addEventListener('click', () => {
        readStep();
        if (!validStep()) return toast(t('err_required'));
        d.step = Math.min(4, d.step + 1);
        paint();
      });
      const back = $('#backBtn');
      if (back) back.addEventListener('click', () => { readStep(); d.step = Math.max(1, d.step - 1); paint(); });
      const file = $('#rPhotos');
      if (file) file.addEventListener('change', async () => {
        const files = Array.from(file.files || []).slice(0, 2 - d.photos.length);
        for (const f of files) d.photos.push(await compressImage(f));
        paintThumbs();
      });
      if (d.step === 4) paintThumbs();
      const submit = $('#submitBtn');
      if (submit) submit.addEventListener('click', async () => {
        readStep();
        if (!validStep()) return toast(t('err_q'));
        submit.disabled = true;
        submit.textContent = t('loading');
        try {
          const payload = {
            kind: d.kind, category: d.category, title: d.title, description: d.description,
            color: d.color, area: d.village || d.city || d.gov, gov: d.gov, city: d.city, village: d.village,
            place: d.place, lat: d.lat, lng: d.lng,
            event_date: d.date, photos: d.photos,
            questions: d.questions.filter(q => q.q && q.a).map(q => ({prompt: q.q, answer: q.a}))
          };
          const res = await API.post('/reports', payload);
          state.draft = null;
          showSuccess(res);
        } catch (e) {
          submit.disabled = false;
          submit.textContent = t('submit');
          toast(e.message || t('error_generic'));
        }
      });
    };

    const showSuccess = (res) => {
      const matches = res.matches || [];
      host.innerHTML = `
      <div class="form-card" style="text-align:center">
        <div style="width:64px;height:64px;border-radius:50%;background:#e6f1ea;color:#245c46;display:grid;place-items:center;margin:0 auto 14px">${icon('check')}</div>
        <h2 class="h2" style="font-size:26px">${t('success_title')}</h2>
        <p class="hint" style="margin-top:6px">${t('report_saved')}</p>
        <div class="qr-code" style="margin:12px auto 6px;letter-spacing:.18em">${res.code}</div>
        <p class="hint">${t('report_server_note')}</p>
        <div style="margin-top:22px;text-align:start">
          <b style="font-size:15px">${matches.length ? t('success_matches') : t('success_none')}</b>
          <div class="grid" style="margin-top:14px;gap:10px">
            ${matches.map(m => `
              <a class="row-card" href="#/item/${m.id}">
                <img src="${photoOf(m)}" alt="" />
                <div class="body"><span class="title">${esc(m.title)}</span>
                <span class="sub">${esc(areaName(m.area))}${m.match && m.match.km != null ? ' · ' + m.match.km + ' ' + (LANG === 'ar' ? 'كم' : 'km') : ''}</span></div>
                <span class="pill pill-gold">${m.match ? m.match.score : ''}%</span>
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
  return new Promise(resolve => {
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

/* ---------------- item ---------------- */
views.item = {
  title: 'تفاصيل البلاغ | دَوَّر',
  async render(){
    const id = state.route.params[0];
    let data;
    try { data = await API.get('/reports/' + encodeURIComponent(id)); }
    catch (e) {
      return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('search', t('item_not_found'), `<a class="btn btn-teal btn-sm" href="#/explore">${t('nav_explore')}</a>`)}</div></section>`;
    }
    const r = data.report;
    const mine = data.mine;
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 28px)">
      <div class="wrap">
        <a href="#/explore" class="btn btn-ghost btn-sm" style="margin-bottom:18px">${icon('arrow')} ${t('nav_explore')}</a>
        <div class="split" style="align-items:start">
          <div class="split-media reveal">
            <img src="${photoOf(r)}" alt="${esc(r.title)}" />
            <span class="tag">${icon(r.kind === 'lost' ? 'search' : 'heart')} ${r.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
          </div>
          <div class="reveal">
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
              <span class="pill pill-neutral">${catName(r.category)}</span>
              <span class="pill ${r.status === 'closed' ? 'pill-found' : 'pill-neutral'}">${t('status_' + r.status)}</span>
              ${mine ? `<span class="pill pill-neutral">${esc(mine.code)}</span>` : ''}
            </div>
            <h1 class="h2">${esc(r.title)}</h1>
            <p class="lead" style="margin-top:12px">${esc(r.description)}</p>
            <div class="card" style="padding:16px;margin-top:20px;display:grid;gap:10px">
              <div style="display:flex;gap:9px;align-items:center;font-size:14px">${icon('pin')}<span>${esc(areaName(r.area))} · ${LANG === 'ar' ? 'موقع تقريبي على الخريطة' : 'approximate map location'}</span></div>
              ${mine ? `<div style="display:flex;gap:9px;align-items:center;font-size:14px">${icon('route')}<span>${esc(mine.place || '')}</span></div>` : ''}
              <div style="display:flex;gap:9px;align-items:center;font-size:14px">${icon('clock')}<span>${fmtDate(r.event_date)} · ${timeAgo(r.created_at)}</span></div>
              <div style="display:flex;gap:9px;align-items:center;font-size:14px">${icon('user')}<span>${esc(data.owner ? data.owner.display_name : '')}${data.owner && data.owner.rating ? ` · ★ ${data.owner.rating} (${data.owner.rating_count})` : ''}</span></div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:20px">
              ${mine
                ? `<a class="btn btn-primary" href="#/matches">${icon('route')} ${t('go_matches')}</a>`
                : `<button class="btn btn-primary" id="chatBtn" data-report="${r.id}">${icon('chat')} ${LANG === 'ar' ? 'كلّم صاحب البلاغ' : 'Message the owner'}</button>
                   <a class="btn btn-ghost" href="#/verify/${r.id}">${icon('shield')} ${LANG === 'ar' ? 'أثبت إنه بتاعك (اختياري)' : 'Prove ownership (optional)'}</a>`}
              <button class="btn btn-ghost" id="shareBtn">${icon('copy')} ${t('share_wa')}</button>
            </div>
          </div>
        </div>
        <div id="itemMap" style="height:320px;border-radius:var(--r-lg);overflow:hidden;border:1px solid var(--line);margin-top:26px" class="reveal"></div>
      </div>
    </section>`;
  },
  after(){
    const id = state.route.params[0];
    API.get('/reports/' + encodeURIComponent(id)).then(data => {
      const r = data.report;
      const node = $('#itemMap');
      if (!node || !r.approx || typeof r.approx.lat !== 'number') return;
      const map = baseMap(node, [r.approx.lat, r.approx.lng], 14);
      L.marker([r.approx.lat, r.approx.lng], {icon: pin(r.kind)}).addTo(map).bindPopup(popupFor(r)).openPopup();
      L.circle([r.approx.lat, r.approx.lng], {radius: 420, color: '#12433f', weight: 1, opacity: .35, fillColor: '#12433f', fillOpacity: .06}).addTo(map);
      const chatBtn = $('#chatBtn');
      if (chatBtn) chatBtn.addEventListener('click', async () => {
        chatBtn.disabled = true;
        try {
          const res = await API.post(`/reports/${encodeURIComponent(chatBtn.dataset.report)}/thread`, {});
          location.hash = '#/thread/' + res.thread_id;
        } catch (e) {
          chatBtn.disabled = false;
          if (e && e.status === 401) { location.hash = '#/login?next=' + encodeURIComponent('#/item/' + chatBtn.dataset.report); return; }
          toast(e.message || (LANG === 'ar' ? 'حصلت مشكلة، جرّب تاني' : 'Something went wrong'));
        }
      });
      const share = $('#shareBtn');
      if (share) share.addEventListener('click', async () => {
        const url = location.href.split('#')[0] + `#/item/${r.id}`;
        try {
          if (navigator.share) await navigator.share({title: 'دَوَّر', text: r.title, url});
          else { await navigator.clipboard.writeText(`${r.title}\n${url}`); toast(t('copied')); }
        } catch (e) {}
      });
    }).catch(() => {});
  }
};

/* ---------------- matches ---------------- */
views.matches = {
  title: 'المطابقات | دَوَّر',
  async render(){
    if (!Store.user) {
      return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px">
        <div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2>
        <div style="display:flex;gap:10px;justify-content:center;margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent('#/matches')}">${t('nav_login')}</a>
        <a class="btn btn-ghost" href="#/register?next=${encodeURIComponent('#/matches')}">${t('nav_register')}</a></div></div>
      </div></section>`;
    }
    let groups = [];
    try { groups = (await API.get('/matches')).groups; } catch (e) {}
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap" style="max-width:1000px">
        <span class="eyebrow">${LANG === 'ar' ? 'ذكاء المطابقة' : 'Smart matching'}</span>
        <h1 class="h1" style="font-size:clamp(28px,4vw,44px)">${t('matches_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('matches_lead')}</p>
        <p class="hint" style="margin-top:8px">${t('score_server')}</p>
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
                  <a class="mr-media" href="#/item/${m.id}">
                    <img src="${photoOf(m)}" alt="" />
                    <span class="rc-score" style="inset-inline-end:10px;top:10px;position:absolute">${m.match.score}%</span>
                  </a>
                  <div class="mr-body">
                    <div class="mr-top">
                      <span class="pill ${m.kind === 'lost' ? 'pill-lost' : 'pill-found'}">${m.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
                      <span class="pill pill-neutral">${catName(m.category)}</span>
                      <span class="hint">${esc(areaName(m.area))}</span>
                    </div>
                    <a class="mr-title" href="#/item/${m.id}">${esc(m.title)}</a>
                    <div class="breakdown" style="margin-top:6px">
                      ${[['bd_cat','cat'],['bd_text','text'],['bd_dist','dist'],['bd_time','time']].map(([k, key]) => `
                        <div class="bd-row"><span>${t(k)}</span><span class="bar"><i style="width:${m.match.parts[key]}%"></i></span><b>${m.match.parts[key]}%</b></div>`).join('')}
                    </div>
                    <div class="mr-actions">
                      <a class="btn btn-primary btn-sm" href="#/verify/${m.id}">${icon('shield')} ${t('verify')}</a>
                      <a class="btn btn-ghost btn-sm" href="#/item/${m.id}">${t('view')}</a>
                    </div>
                  </div>
                </div>`).join('')}
            </div>
          </div>`).join('')
        : emptyState('route', t('empty_matches'), `<a class="btn btn-teal btn-sm" href="#/report">${t('cta_btn')}</a>`)}
      </div>
    </section>`;
  }
};

/* ---------------- verify + claim ---------------- */
views.verify = {
  title: 'إثبات الملكية | دَوَّر',
  async render(){
    if (!Store.user) return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px"><div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2><div style="margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent(location.hash)}">${t('nav_login')}</a></div></div></div></section>`;
    const id = state.route.params[0];
    let data;
    try { data = await API.get('/reports/' + encodeURIComponent(id)); }
    catch (e) { return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('search', t('item_not_found'))}</div></section>`; }
    const r = data.report;
    const qs = data.questions || [];
    const mine = data.mine || (Store.user && r.user_id === Store.user.id);
    if (mine) {
      const myQs = (data.mine && data.mine.questions) || [];
      return `<section class="section" style="padding-top:calc(var(--nav-h) + 30px)">
        <div class="wrap" style="max-width:760px">
          <span class="eyebrow">${LANG === 'ar' ? 'بلاغك' : 'Your report'}</span>
          <h1 class="h1" style="font-size:clamp(26px,3.6vw,40px)">${LANG === 'ar' ? 'إدارة البلاغ' : 'Manage report'}</h1>
          <p class="lead" style="margin-top:10px">${LANG === 'ar' ? 'ده بلاغك إنت، فمش محتاج تثبت ملكيته. من هنا تدير أسئلة التحقق وتتابع المطابقات.' : 'This is your own report, so no ownership proof is needed.'}</p>
          <div class="form-card" style="margin-top:22px">
            <div style="display:flex;gap:12px;align-items:center;margin-bottom:16px">
              <img src="${photoOf(r)}" alt="" style="width:74px;height:74px;border-radius:12px;object-fit:cover" />
              <div><b style="font-size:15.5px">${esc(r.title)}</b><div class="hint">${esc(areaName(r.area))} · ${fmtDate(r.event_date)} · ${esc(r.code || '')}</div></div>
            </div>
            <b style="display:block;margin-bottom:6px">${LANG === 'ar' ? 'أسئلة التحقق الحالية' : 'Current verification questions'}</b>
            ${myQs.length ? `<ul class="ticks" style="margin-bottom:14px">${myQs.map(q => `<li>${icon('check')}<span>${esc(q.prompt)}</span></li>`).join('')}</ul>`
              : `<p class="hint" style="color:var(--rust);font-weight:700">${LANG === 'ar' ? 'البلاغ ده من غير أسئلة تحقق، فمحدش يقدر يثبت إنه بتاعه. ضيف سؤالين على الأقل.' : 'No verification questions yet.'}</p>`}
            <div style="margin-top:10px">
              <label class="fl">${LANG === 'ar' ? 'ضيف / عدّل سؤالين (السؤال + الإجابة الصح)' : 'Add two questions'}</label>
              <div style="display:grid;gap:10px;margin-top:8px">
                <input class="input" id="nq1" placeholder="${LANG === 'ar' ? 'السؤال الأول' : 'Question 1'}" maxlength="120" />
                <input class="input" id="na1" placeholder="${LANG === 'ar' ? 'الإجابة الصح' : 'Answer 1'}" maxlength="120" />
                <input class="input" id="nq2" placeholder="${LANG === 'ar' ? 'السؤال التاني' : 'Question 2'}" maxlength="120" />
                <input class="input" id="na2" placeholder="${LANG === 'ar' ? 'الإجابة الصح' : 'Answer 2'}" maxlength="120" />
              </div>
              <button class="btn btn-primary btn-sm" id="saveQs" style="margin-top:12px">${LANG === 'ar' ? 'احفظ الأسئلة' : 'Save questions'}</button>
              <p class="hint" id="qsMsg" style="margin-top:10px"></p>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
              <a class="btn btn-teal btn-sm" href="#/matches">${icon('route')} ${t('go_matches')}</a>
              <a class="btn btn-ghost btn-sm" href="#/my">${t('my_title')}</a>
            </div>
          </div>
        </div>
      </section>`;
    }
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 30px)">
      <div class="wrap" style="max-width:760px">
        <span class="eyebrow">${LANG === 'ar' ? 'الخطوة الأهم' : 'The key step'}</span>
        <h1 class="h1" style="font-size:clamp(26px,3.6vw,40px)">${t('verify_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('verify_lead')}</p>
        <div class="form-card" style="margin-top:24px">
          <div style="display:flex;gap:12px;align-items:center;margin-bottom:18px">
            <img src="${photoOf(r)}" alt="" style="width:74px;height:74px;border-radius:12px;object-fit:cover" />
            <div><b style="font-size:15.5px">${esc(r.title)}</b><div class="hint">${esc(areaName(r.area))} · ${fmtDate(r.event_date)}</div></div>
          </div>
          ${qs.length ? qs.map((q, i) => `<div style="margin-bottom:14px"><label class="fl">${esc(q.prompt)}</label><input class="input" data-q="${i}" placeholder="${t('answer_ph')}" maxlength="200" /></div>`).join('')
            : `<div class="notice" style="border-color:var(--rust)">${icon('shield')}<span><b>البلاغ ده من غير أسئلة تحقق، فمفيش طريقة تثبت بيه ملكيتك.</b><br/>كلّم صاحب البلاغ يضيف سؤالين من صفحة بلاغه، وبعدها تقدر تثبت ملكيتك.</span></div>`}
          <button class="btn btn-primary btn-block" id="verifyBtn" style="margin-top:8px" ${qs.length ? '' : 'disabled'}>${icon('shield')} ${qs.length ? t('verify_btn') : (LANG === 'ar' ? 'مستني صاحب البلاغ يضيف الأسئلة' : 'Waiting for questions')}</button>
          <p class="hint" id="verifyMsg" style="margin-top:12px"></p>
        </div>
      </div>
    </section>`;
  },
  after(){
    const id = state.route.params[0];
    const saveQs = $('#saveQs');
    if (saveQs) saveQs.addEventListener('click', async () => {
      const msg = $('#qsMsg');
      const qs = [
        {prompt: $('#nq1').value.trim(), answer: $('#na1').value.trim()},
        {prompt: $('#nq2').value.trim(), answer: $('#na2').value.trim()}
      ].filter(q => q.prompt && q.answer);
      if (qs.length < 2) { msg.innerHTML = `<span style="color:var(--rust);font-weight:700">لازم سؤالين بإجاباتهم.</span>`; return; }
      saveQs.disabled = true;
      try {
        await API.post(`/reports/${encodeURIComponent(id)}/questions`, {questions: qs});
        toast('الأسئلة اتحفظت');
        render();
      } catch (e) {
        msg.innerHTML = `<span style="color:var(--rust);font-weight:700">${esc(e.message || 'حصلت مشكلة، جرّب تاني')}</span>`;
        saveQs.disabled = false;
      }
    });
    const btn = $('#verifyBtn');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      const answers = $$('input[data-q]').map(i => i.value.trim());
      btn.disabled = true;
      try {
        const res = await API.post(`/reports/${encodeURIComponent(id)}/claim`, {answers});
        toast(t('verify_ok'));
        location.hash = `#/thread/${res.thread_id}`;
      } catch (e) {
        btn.disabled = false;
        const msg = e.status === 403
          ? (LANG === 'ar' ? 'الإجابة مش مطابقة. جرّب تاني، أو كلّم صاحب البلاغ واتفق معاه على التسليم.' : 'Answers did not match. Try again or message the owner.')
          : esc(e.message);
        $('#verifyMsg').innerHTML = `<span style="color:var(--rust);font-weight:700">${msg}</span>
          <div style="margin-top:10px"><button class="btn btn-teal btn-sm" id="verifyChatBtn">${icon('chat')} ${LANG === 'ar' ? 'كلّم صاحب البلاغ' : 'Message the owner'}</button></div>`;
        const cb = $('#verifyChatBtn');
        if (cb) cb.addEventListener('click', async () => {
          try { const res = await API.post(`/reports/${encodeURIComponent(id)}/thread`, {}); location.hash = '#/thread/' + res.thread_id; }
          catch (err) { toast(err.message || 'حصلت مشكلة'); }
        });
      }
    });
  }
};
