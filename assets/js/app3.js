/* ============ DAWWER — auth, messages, my reports, notifications, handover, admin ============ */


/* compress an image file on the device until it fits the byte budget */
function shrinkImage(file, maxSide, quality, maxBytes){
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let {width, height} = img;
      const scale = Math.min(1, maxSide / Math.max(width, height));
      width = Math.round(width * scale); height = Math.round(height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      let q = quality;
      let out = canvas.toDataURL('image/jpeg', q);
      while (out.length * 0.75 > maxBytes && q > 0.35) {
        q -= 0.1;
        out = canvas.toDataURL('image/jpeg', q);
      }
      if (out.length * 0.75 > maxBytes) return reject(new Error('الصورة كبيرة، جرّب صورة أصغر'));
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('مقدرناش نقرا الصورة')); };
    img.src = url;
  });
}

/* ---------------- auth ---------------- */
function googleMark(){
  return `<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" style="flex:0 0 auto">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>`;
}

function authForm(mode){
  const next = state.route.query.next || '#/';
  return `<section class="section" style="padding-top:calc(var(--nav-h) + 40px)">
    <div class="wrap" style="max-width:560px">
      <span class="eyebrow">${mode === 'login' ? t('auth_title') : t('nav_register')}</span>
      <h1 class="h1" style="font-size:clamp(28px,4vw,40px)">${mode === 'login' ? t('auth_title') : t('auth_register_title')}</h1>
      <p class="lead" style="margin-top:10px">${t('auth_lead')}</p>
      <form class="form-card" id="authForm" style="margin-top:22px;display:grid;gap:14px">
        <div>
          <label class="fl" for="aHandle">${t('auth_handle')}</label>
          <input class="input" id="aHandle" autocomplete="username" required minlength="3" maxlength="24" dir="ltr" />
          <p class="hint">${t('auth_handle_hint')}</p>
        </div>
        ${mode === 'register' ? `<div><label class="fl" for="aName">${t('auth_name')}</label><input class="input" id="aName" required minlength="2" maxlength="40" /></div>` : ''}
        <div>
          <label class="fl" for="aPass">${t('auth_password')}</label>
          <input class="input" id="aPass" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" required minlength="8" />
          <p class="hint">${t('auth_password_hint')}</p>
        </div>
        ${mode === 'register' ? `<div>
          <label class="fl" for="gGov">${LANG === 'ar' ? 'مكانك (اختياري)' : 'Your place (optional)'}</label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <button id="gGov" data-value=""></button>
            <button id="gCity" data-value=""></button>
          </div>
          <div style="margin-top:10px"><button id="gVillage" data-value=""></button></div>
          <p class="hint">${LANG === 'ar' ? 'مش إجباري — تقدر تكمّله بعدين من حسابك.' : 'Optional - you can add it later.'}</p>
        </div>` : ''}
        <a class="btn btn-google" href="/api/auth/google" style="justify-content:center;text-align:center;gap:10px">${googleMark()} <span>${LANG === 'ar' ? 'كمّل بجوجل' : 'Continue with Google'}</span></a>
        <div class="hint" style="text-align:center;margin:-4px 0 2px">${LANG === 'ar' ? 'أو بالحساب العادي' : 'or with your account'}</div>
        <button class="btn btn-primary" type="submit">${mode === 'login' ? t('auth_login_btn') : t('auth_register_btn')}</button>
        <p class="hint" id="authMsg"></p>
        <p class="hint">${mode === 'login'
          ? `<a href="#/register?next=${encodeURIComponent(next)}" style="font-weight:700;color:var(--teal)">${t('auth_new')}</a>`
          : `<a href="#/login?next=${encodeURIComponent(next)}" style="font-weight:700;color:var(--teal)">${t('auth_have')}</a>`}</p>
      </form>
    </div>
  </section>`;
}

async function bindPlacePicker(govSel, citySel, vilSel, govList, cityList, vilList){
  const govEl = $(govSel);
  if (!govEl) return;
  const fillList = (id, rows) => { const l = $(id); if (l) l.innerHTML = rows.map(r => `<option value="${esc(r.name_ar)}"></option>`).join(''); };
  let govs = [], cities = [];
  try { govs = (await API.get('/geo/govs')).govs; fillList(govList, govs); } catch (e) {}
  const startGov = govEl.value.trim();
  govEl.addEventListener('change', async () => {
    $(citySel).value = ''; $(vilSel).value = '';
    fillList(cityList, []); fillList(vilList, []);
    const g = govs.find(x => x.name_ar === govEl.value.trim());
    if (!g) return;
    try { cities = (await API.get('/geo/cities?gov=' + g.id)).cities; fillList(cityList, cities); } catch (e) {}
  });
  $(citySel).addEventListener('change', async () => {
    $(vilSel).value = '';
    fillList(vilList, []);
    const c = cities.find(x => x.name_ar === $(citySel).value.trim());
    if (!c) return;
    try { const areas = (await API.get('/geo/areas?city=' + c.id)).areas; fillList(vilList, areas); } catch (e) {}
  });
  if (startGov) {
    const g = govs.find(x => x.name_ar === startGov);
    if (g) { try { cities = (await API.get('/geo/cities?gov=' + g.id)).cities; fillList(cityList, cities); } catch (e) {} }
  }
}

async function bindGeoPicker(){
  const govEl = $('#gGov');
  if (!govEl) return;
  const fillList = (id, rows) => { const l = $(id); if (l) l.innerHTML = rows.map(r => `<option value="${esc(r.name_ar)}"></option>`).join(''); };
  let govs = [], cities = [];
  try { govs = (await API.get('/geo/govs')).govs; fillList('#gGovList', govs); } catch (e) {}
  govEl.addEventListener('change', async () => {
    $('#gCity').value = ''; $('#gVillage').value = '';
    fillList('#gCityList', []); fillList('#gVillageList', []);
    const g = govs.find(x => x.name_ar === govEl.value.trim());
    if (!g) return;
    try { cities = (await API.get('/geo/cities?gov=' + g.id)).cities; fillList('#gCityList', cities); } catch (e) {}
  });
  $('#gCity').addEventListener('change', async () => {
    $('#gVillage').value = '';
    fillList('#gVillageList', []);
    const c = cities.find(x => x.name_ar === $('#gCity').value.trim());
    if (!c) return;
    try { const areas = (await API.get('/geo/areas?city=' + c.id)).areas; fillList('#gVillageList', areas); } catch (e) {}
  });
}

function bindAuth(mode){
  const form = $('#authForm');
  if (!form) return;
  if (mode === 'register') DAWWER.geoPicker({gov:'#gGov', city:'#gCity', village:'#gVillage'});
  const next = state.route.query.next || '#/';
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#authMsg');
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const body = {handle: $('#aHandle').value.trim().toLowerCase(), password: $('#aPass').value};
      if (mode === 'register') {
        body.display_name = $('#aName').value.trim();
        body.gov = ($('#gGov').dataset.value || '').trim();
        body.city = ($('#gCity').dataset.value || '').trim();
        body.village = ($('#gVillage').dataset.value || '').trim();
      }
      const res = await API.post(mode === 'login' ? '/auth/login' : '/auth/register', body);
      Store.user = res.user;
      await refreshSession();
      startPolling();
      if (res.first_admin) toast(t('auth_first_admin'));
      location.hash = next || '#/';
      render();
    } catch (err) {
      btn.disabled = false;
      msg.innerHTML = `<span style="color:var(--rust);font-weight:700">${err.status === 409 ? t('auth_taken') : err.status === 401 ? t('auth_wrong') : esc(err.message)}</span>`;
    }
  });
}

async function authView(mode){
  if (!Store.stats) { try { Store.stats = await API.get('/stats'); } catch (e) {} }
  return authForm(mode);
}
views.login = {title: 'دخول | دَوَّر', render(){ return authView('login'); }, after(){ bindAuth('login'); }};
views.register = {title: 'حساب جديد | دَوَّر', render(){ return authView('register'); }, after(){ bindAuth('register'); }};

/* ---------------- messages ---------------- */
views.messages = {
  title: 'الرسائل | دَوَّر',
  async render(){
    if (!Store.user) return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px"><div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2><div style="margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent('#/messages')}">${t('nav_login')}</a></div></div></div></section>`;
    let threads = [];
    try { threads = (await API.get('/threads')).threads; } catch (e) {}
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap" style="max-width:880px">
        <span class="eyebrow">${LANG === 'ar' ? 'محادثات' : 'Chats'}</span>
        <h1 class="h1" style="font-size:clamp(28px,4vw,44px)">${t('msgs_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('msgs_lead')}</p>
        <div class="grid" style="margin-top:26px;gap:12px">
          ${threads.length ? threads.map(th => `
            <a class="row-card" href="#/thread/${th.id}">
              <img src="${(th.report && th.report.photo) || './assets/img/item-other.jpg'}" alt="" />
              <div class="body">
                <span class="title">${esc(th.other.name)}${th.report && th.report.category ? ' · ' + catName(th.report.category) : ''}</span>
                <span class="sub">${esc(th.last_message || '')}</span>
              </div>
              <div style="display:grid;gap:6px;justify-items:end">
                <span class="pill ${th.status === 'delivered' ? 'pill-found' : 'pill-gold'}">${th.status === 'delivered' ? t('status_closed') : th.score + '%'}</span>
                ${th.unread ? `<span class="pill pill-lost">${th.unread}</span>` : ''}
              </div>
            </a>`).join('') : emptyState('chat', t('empty_threads'), `<a class="btn btn-teal btn-sm" href="#/matches">${t('matches_title')}</a>`)}
        </div>
      </div>
    </section>`;
  }
};

/* ---------------- thread ---------------- */
views.thread = {
  title: 'محادثة | دَوَّر',
  async render(){
    if (!Store.user) return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px"><div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2><div style="margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent(location.hash)}">${t('nav_login')}</a></div></div></div></section>`;
    const id = state.route.params[0];
    let data;
    try { data = await API.get('/threads/' + encodeURIComponent(id)); }
    catch (e) { return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('chat', t('no_msgs'))}</div></section>`; }
    const th = data.thread;
    const closed = th.status === 'delivered';
    const rated = (data.ratings || []).some(r => r.rater_id === Store.user.id);
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 24px)">
      <div class="wrap" style="max-width:860px">
        <a href="#/messages" class="btn btn-ghost btn-sm" style="margin-bottom:14px">${icon('arrow')} ${t('msgs_title')}</a>
        <div class="thread">
          <div class="thread-head">
            ${data.other.avatar ? `<img class="avatar avatar-img" src="${esc(data.other.avatar)}" alt="" />` : `<span class="avatar">${esc((data.other.display_name || 'D').slice(0, 1))}</span>`}
            <div style="flex:1">
              <b style="font-size:15px">${esc(data.other.display_name)}</b>
              <div class="hint">${esc(data.other_report ? data.other_report.title : '')}${data.other.rating ? ` · ★ ${data.other.rating}` : ''}</div>
            </div>
            <span class="pill pill-gold">${th.score}% ${t('score')}</span>
            <span class="pill ${th.verified ? 'pill-found' : 'pill-neutral'}">${th.verified ? (LANG === 'ar' ? 'عدّى التحقق' : 'verified') : (LANG === 'ar' ? 'لسه مااتحققش' : 'not verified')}</span>
            <span class="pill ${closed ? 'pill-found' : 'pill-neutral'}">${closed ? t('status_closed') : t('status_open')}</span>
          </div>
          <div class="msgs" id="msgs">
            ${data.messages.map(m => {
              const cls = m.kind === 'system' ? 'sys' : (m.user_id === Store.user.id ? 'me' : 'them');
              const time = new Date(m.created_at).toLocaleTimeString(LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {hour: '2-digit', minute: '2-digit'});
              if (m.kind === 'photo' && m.photo_id) {
                const url = `/api/threads/${encodeURIComponent(th.id)}/photo/${encodeURIComponent(m.photo_id)}`;
                return `<div class="msg ${cls} msg-photo">
                  <a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="صورة في المحادثة" loading="lazy" /></a>
                  <span class="t">${time}</span>
                  ${cls === 'them' ? `<button type="button" class="proof-btn" data-proof="${esc(m.photo_id)}">${LANG === 'ar' ? 'الصورة دي تثبت الملكية' : 'This proves ownership'}</button>` : ''}
                </div>`;
              }
              return `<div class="msg ${cls}">${esc(m.body)}${cls === 'sys' ? '' : `<span class="t">${time}</span>`}</div>`;
            }).join('')}
          </div>
          ${closed ? `<div style="padding:14px 18px;border-top:1px solid var(--line);background:#fffdf7" class="hint">${t('closed_chat')}</div>` : `
          <div class="quick">
            <button type="button" data-q="${LANG === 'ar' ? 'أنا صاحب الغرض، ممكن نتقابل إمتى؟' : 'I am the owner, when can we meet?'}">${LANG === 'ar' ? 'أنا صاحب الغرض' : 'I am the owner'}</button>
            <button type="button" data-q="${LANG === 'ar' ? 'ممكن نتقابل في مكان عام؟' : 'Can we meet in a public place?'}">${LANG === 'ar' ? 'مكان عام' : 'Public place'}</button>
          </div>
          <div class="composer">
            <input id="msgInput" placeholder="${t('chat_placeholder')}" maxlength="1000" />
            <button class="btn btn-primary" id="sendBtn">${icon('arrowLeft')} ${t('send')}</button>
            <label class="btn btn-ghost attach-btn" title="${LANG === 'ar' ? 'ابعت صورة' : 'Send a photo'}">
              ${icon('camera')}
              <input type="file" id="photoInput" accept="image/*" capture="environment" hidden />
            </label>
          </div>
          <p class="hint" style="padding:0 18px 10px">${LANG === 'ar' ? 'الصور بتتشال قبل الرفع وتوصل لحد 320 كيلوبايت، ومحدش يشوفها غير طرفي المحادثة.' : 'Photos are compressed before upload (max 320KB) and only the two of you can see them.'}</p>`}
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
          ${!closed ? `<a class="btn btn-teal" href="#/handover/${th.id}">${icon('qr')} ${t('qr_handover')}</a>` : ''}
          ${data.my_report ? `<a class="btn btn-ghost" href="#/item/${data.my_report.id}">${t('for_report')} ${esc(data.my_report.title)}</a>` : ''}
        </div>
        ${closed && !rated ? `
        <div class="form-card" style="margin-top:18px">
          <h3 class="h3">${t('rate_title')}</h3>
          <p class="hint">${t('rate_lead')}</p>
          <div style="display:flex;gap:8px;margin:14px 0" id="stars">
            ${[1,2,3,4,5].map(n => `<button type="button" class="chip" data-star="${n}">${n} ★</button>`).join('')}
          </div>
          <input class="input" id="rateComment" placeholder="${t('rate_comment')}" maxlength="300" />
          <button class="btn btn-primary" id="rateBtn" style="margin-top:12px">${t('rate_btn')}</button>
        </div>` : ''}
      </div>
    </section>`;
  },
  after(){
    const id = state.route.params[0];
    const box = $('#msgs');
    if (box) box.scrollTop = box.scrollHeight;
    const input = $('#msgInput');
    if (input) {
      const send = async () => {
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        try {
          const res = await API.post(`/threads/${encodeURIComponent(id)}/messages`, {body: text});
          const time = new Date(res.message.created_at).toLocaleTimeString(LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {hour: '2-digit', minute: '2-digit'});
          box.insertAdjacentHTML('beforeend', `<div class="msg me">${esc(res.message.body)}<span class="t">${time}</span></div>`);
          box.scrollTop = box.scrollHeight;
        } catch (e) { toast(e.message || t('error_generic')); }
      };
      $('#sendBtn').addEventListener('click', send);
      input.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
      $$('.quick button').forEach(b => b.addEventListener('click', () => { input.value = b.dataset.q; send(); }));
    }

    /* photo upload: compress on device, then post as data URL (max 320KB) */
    const photoInput = $('#photoInput');
    if (photoInput) photoInput.addEventListener('change', async () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      if (!/^image\//.test(file.type)) { toast('الملف لازم يكون صورة'); photoInput.value = ''; return; }
      try {
        const dataUrl = await shrinkImage(file, 900, 0.72, 320 * 1024);
        await API.post(`/threads/${encodeURIComponent(id)}/photo`, {dataUrl});
        render();
      } catch (e) {
        toast(e.message || 'مقدرناش نرفع الصورة، جرّب صورة أصغر');
      }
      photoInput.value = '';
    });

    /* mark a received photo as proof of ownership */
    $$('[data-proof]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        await API.post(`/threads/${encodeURIComponent(id)}/photo/${encodeURIComponent(b.dataset.proof)}/proof`, {});
        toast('اتعلّمت كدليل على الملكية');
        render();
      } catch (e) { toast(e.message || 'حصلت مشكلة'); b.disabled = false; }
    }));
    let stars = 0;
    $$('[data-star]').forEach(b => b.addEventListener('click', () => {
      stars = parseInt(b.dataset.star, 10);
      $$('[data-star]').forEach(x => x.classList.toggle('active', parseInt(x.dataset.star, 10) <= stars));
    }));
    const rateBtn = $('#rateBtn');
    if (rateBtn) rateBtn.addEventListener('click', async () => {
      if (!stars) return toast(t('rate_stars'));
      try {
        await API.post(`/threads/${encodeURIComponent(id)}/rating`, {stars, comment: $('#rateComment').value.trim()});
        toast(t('rate_done'));
        render();
      } catch (e) { toast(e.message || t('error_generic')); }
    });
  }
};

/* ---------------- my reports ---------------- */
views.my = {
  title: 'بلاغاتي | دَوَّر',
  async render(){
    if (!Store.user) return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px"><div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2><div style="margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent('#/my')}">${t('nav_login')}</a></div></div></div></section>`;
    let reports = [];
    try { reports = (await API.get('/me/reports')).reports; } catch (e) {}
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap" style="max-width:900px">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap">
          <div>
            <span class="eyebrow">${LANG === 'ar' ? 'متابعة' : 'Tracking'}</span>
            <h1 class="h1" style="font-size:clamp(28px,4vw,44px)">${t('my_title')}</h1>
            <p class="lead" style="margin-top:10px">${t('my_lead')}</p>
          </div>
          <a class="btn btn-primary" href="#/report">${icon('plus')} ${t('cta_btn')}</a>
        </div>
        <div class="grid" style="margin-top:26px;gap:12px">
          ${reports.length ? reports.map(r => `
            <div class="card" style="padding:14px;display:flex;gap:14px;align-items:center;flex-wrap:wrap">
              <img src="${photoOf(r)}" alt="" style="width:76px;height:76px;border-radius:12px;object-fit:cover" />
              <div style="flex:1;min-width:180px">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px">
                  <span class="pill ${r.kind === 'lost' ? 'pill-lost' : 'pill-found'}">${r.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
                  ${statusPill(r)}
                  <span class="pill pill-neutral">${esc(r.code || '')}</span>
                </div>
                <b style="font-size:15.5px">${esc(r.title)}</b>
                <div class="hint">${esc(areaName(r.area))} · ${fmtDate(r.event_date)} · ${r.matches} ${LANG === 'ar' ? 'مطابقة' : 'matches'}</div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <a class="btn btn-ghost btn-sm" href="#/item/${r.id}">${t('view')}</a>
                ${r.thread_id ? `<a class="btn btn-teal btn-sm" href="#/thread/${r.thread_id}">${icon('chat')} ${t('nav_messages')}</a>` : ''}
                ${r.status !== 'closed' ? `<button class="btn btn-ghost btn-sm" data-close="${r.id}">${t('close_report')}</button>` : ''}
                <button class="btn btn-ghost btn-sm" data-del="${r.id}" aria-label="${t('delete_report')}">${icon('trash')}</button>
              </div>
            </div>`).join('') : emptyState('docs', t('empty_mine'), `<a class="btn btn-teal btn-sm" href="#/report">${t('cta_btn')}</a>`)}
        </div>
      </div>
    </section>`;
  },
  after(){
    $$('[data-close]').forEach(btn => btn.addEventListener('click', async () => {
      try { await API.patch('/reports/' + btn.dataset.close, {status: 'closed'}); toast(t('status_closed')); render(); }
      catch (e) { toast(e.message || t('error_generic')); }
    }));
    $$('[data-del]').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm(LANG === 'ar' ? 'هتحذف البلاغ نهائيًا. متأكد؟' : 'Delete this report for good?')) return;
      try { await API.del('/reports/' + btn.dataset.del); toast(t('delete_report')); render(); }
      catch (e) { toast(e.message || t('error_generic')); }
    }));
  }
};

/* ---------------- notifications ---------------- */
views.notifications = {
  title: 'الإشعارات | دَوَّر',
  async render(){
    if (!Store.user) return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px"><div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2><div style="margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent('#/notifications')}">${t('nav_login')}</a></div></div></div></section>`;
    let items = [];
    try { items = (await API.get('/notifications')).notifications; } catch (e) {}
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap" style="max-width:760px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
          <h1 class="h1" style="font-size:clamp(26px,3.6vw,38px)">${t('notif_title')}</h1>
          <button class="btn btn-ghost btn-sm" id="readAll">${t('notif_read_all')}</button>
        </div>
        <div class="grid" style="margin-top:22px;gap:10px">
          ${items.length ? items.map(n => `
            <a class="row-card" href="${n.link || '#/'}">
              <span class="avatar" style="background:${n.read ? '#8d8272' : '#12433f'}">${icon('bell')}</span>
              <div class="body"><span class="title">${esc(n.title)}</span><span class="sub">${esc(n.body || '')} · ${timeAgo(n.created_at)}</span></div>
              ${n.read ? '' : '<span class="pill pill-gold">new</span>'}
            </a>`).join('') : emptyState('bell', t('empty_notifications'))}
        </div>
      </div>
    </section>`;
  },
  after(){
    const btn = $('#readAll');
    if (btn) btn.addEventListener('click', async () => {
      await API.post('/notifications/read', {});
      await refreshSession();
      render();
    });
  }
};

/* ---------------- profile ---------------- */
views.profile = {
  title: 'حسابي | دَوَّر',
  async render(){
    if (!Store.user) {
      return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px"><div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2><div style="display:flex;gap:10px;justify-content:center;margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent('#/profile')}">${t('nav_login')}</a><a class="btn btn-ghost" href="#/register?next=${encodeURIComponent('#/profile')}">${t('nav_register')}</a></div></div></div></section>`;
    }
    try { const me = await API.get('/auth/me'); if (me && me.user) Store.user = me.user; } catch (e) {}
    let faceEnrolled = false;
    try { faceEnrolled = (await API.get('/me/face')).enrolled; } catch (e) {}
    const u = Store.user;
    const welcome = state.route.query.welcome === '1' || !u.gov;
    let reports = [];
    try { reports = (await API.get('/me/reports')).reports; } catch (e) {}
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 30px)">
      <div class="wrap" style="max-width:820px">
        <span class="eyebrow">${LANG === 'ar' ? 'حسابك' : 'Your account'}</span>
        <h1 class="h1" style="font-size:clamp(26px,4vw,40px)">${t('profile_title')}</h1>

        ${welcome ? `<div class="card" style="margin-top:16px;padding:16px;border-inline-start:4px solid var(--gold,#c98a2b);background:#fffaf0">
          <b style="display:block;margin-bottom:4px">${LANG === 'ar' ? 'خطوة أخيرة: كمّل عنوانك' : 'One last step: add your place'}</b>
          <span class="hint">${LANG === 'ar' ? 'اختار محافظتك ومدينتك ووريتك عشان البلاغات القريبة منك تظهرلك.' : 'Pick your governorate, city and village so nearby reports reach you.'}</span>
        </div>` : ''}

        <div class="form-card" style="margin-top:20px;display:grid;gap:14px">
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
            ${u.avatar
              ? `<img class="avatar avatar-img" id="pAvatar" style="width:64px;height:64px" src="${esc(u.avatar)}" alt="" />`
              : `<div class="avatar avatar-letter" style="width:64px;height:64px;font-size:22px">${esc((u.display_name || u.handle || '?').trim().charAt(0))}</div>`}
            <div style="min-width:0;flex:1">
              <b style="font-size:17px;display:block">${esc(u.display_name)}</b>
              <span class="hint" dir="ltr">@${esc(u.handle)}${u.email ? ' · ' + esc(u.email) : ''}</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="btn btn-ghost btn-sm" href="#/face">${icon('camera')} ${LANG === 'ar' ? (u.avatar ? 'غيّر الصورة' : 'حطّ صورة') : 'Change photo'}</a>
              ${u.avatar ? `<button class="btn btn-ghost btn-sm" id="avatarDelete" style="color:var(--rust)">${LANG === 'ar' ? 'احذف الصورة' : 'Delete photo'}</button>` : ''}
            </div>
          </div>

          <div><label class="fl" for="pName">${t('auth_name')}</label><input class="input" id="pName" value="${esc(u.display_name)}" maxlength="40" /></div>

          <div>
            <label class="fl">${LANG === 'ar' ? 'مكانك' : 'Your place'}</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
              <button id="pGov" data-value="${esc(u.gov || '')}"></button>
              <button id="pCity" data-value="${esc(u.city || '')}"></button>
            </div>
            <div style="margin-top:10px"><button id="pVillage" data-value="${esc(u.village || '')}"></button></div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <div><label class="fl">${LANG === 'ar' ? 'تاريخ الانضمام' : 'Joined'}</label><input class="input" value="${fmtDate(u.created_at)}" disabled /></div>
            <div><label class="fl">${LANG === 'ar' ? 'التقييم' : 'Rating'}</label><input class="input" value="${u.rating ? '★ ' + u.rating + ' (' + u.rating_count + ')' : (LANG === 'ar' ? 'لسه مفيش تقييم' : 'no ratings yet')}" disabled /></div>
          </div>

          <div style="border:1px solid var(--line);border-radius:12px;padding:12px;display:grid;gap:8px">
            <b style="font-size:14.5px">${LANG === 'ar' ? 'تحقق الوش' : 'Face check'}</b>
            <span class="hint">${faceEnrolled ? (LANG === 'ar' ? 'وشك متسجل — بنستخدمه للتأكيد عند التسليم.' : 'Enrolled.') : (LANG === 'ar' ? 'لسه مسجلتش وشك. التحقق ده على مستوى المنتج (مش تحقق هوية حكومي).' : 'Not enrolled yet.')}</span>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <a class="btn btn-teal btn-sm" href="#/face">${icon('camera')} ${faceEnrolled ? (LANG === 'ar' ? 'حدّث صورة الوش' : 'Update face') : (LANG === 'ar' ? 'سجّل وشك' : 'Register face')}</a>
              <a class="btn btn-ghost btn-sm" href="#/face?mode=test">${LANG === 'ar' ? 'جرّب الكاميرا' : 'Test camera'}</a>
              ${faceEnrolled ? `<button class="btn btn-ghost btn-sm" id="faceDelete" style="color:var(--rust)">${LANG === 'ar' ? 'احذف بيانات الوش' : 'Delete face data'}</button>` : ''}
            </div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <button class="btn btn-primary" id="pSave">${LANG === 'ar' ? 'احفظ التعديلات' : 'Save changes'}</button>
            <a class="btn btn-ghost btn-sm" href="#/my">${icon('docs')} ${t('my_title')}</a>
            ${u.role === 'admin' ? `<a class="btn btn-ghost btn-sm" href="#/admin">${icon('shield')} ${t('nav_admin')}</a>` : ''}
            <button class="btn btn-ghost btn-sm" id="profileLogout" style="color:var(--rust)">${t('nav_logout')}</button>
          </div>
          <p class="hint" id="pMsg"></p>
        </div>

        <div style="margin-top:28px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
            <h2 class="h2" style="font-size:22px">${LANG === 'ar' ? 'بلاغاتك وحالتها' : 'Your reports'}</h2>
            <a class="btn btn-teal btn-sm" href="#/report">${icon('plus')} ${t('cta_btn')}</a>
          </div>
          <div class="grid" style="margin-top:14px;gap:10px">
            ${reports.length ? reports.map(r => `
              <div class="card" style="padding:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
                <img src="${photoOf(r)}" alt="" style="width:60px;height:60px;border-radius:10px;object-fit:cover" />
                <div style="flex:1;min-width:170px">
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:3px">
                    <span class="pill ${r.kind === 'lost' ? 'pill-lost' : 'pill-found'}">${r.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
                    ${statusPill(r)}
                    <span class="pill pill-neutral">${esc(r.code || '')}</span>
                  </div>
                  <b style="font-size:15px">${esc(r.title)}</b>
                  <div class="hint">${r.matches} ${LANG === 'ar' ? 'مطابقة' : 'matches'}${r.thread_id ? ' · ' + (LANG === 'ar' ? 'فيه محادثة' : 'chat open') : ''}</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <a class="btn btn-ghost btn-sm" href="#/item/${r.id}">${t('view')}</a>
                  ${r.thread_id ? `<a class="btn btn-teal btn-sm" href="#/thread/${r.thread_id}">${icon('chat')}</a>` : ''}
                </div>
              </div>`).join('') : emptyState('docs', t('empty_mine'), `<a class="btn btn-teal btn-sm" href="#/report">${t('cta_btn')}</a>`)}
          </div>
        </div>
      </div>
    </section>`;
  },
  after(){
    DAWWER.geoPicker({gov:'#pGov', city:'#pCity', village:'#pVillage'});
    const save = $('#pSave');
    if (save) save.addEventListener('click', async () => {
      const msg = $('#pMsg');
      const govVal = ($('#pGov').dataset.value || '').trim();
      const cityVal = ($('#pCity').dataset.value || '').trim();
      if (govVal && !cityVal) {
        if (msg) msg.innerHTML = `<span style="color:var(--rust);font-weight:700">اختار المدينة كمان قبل الحفظ.</span>`;
        return;
      }
      save.disabled = true;
      try {
        const res = await API.patch('/auth/me', {
          display_name: $('#pName').value.trim(),
          gov: ($('#pGov').dataset.value || '').trim(), city: ($('#pCity').dataset.value || '').trim(), village: ($('#pVillage').dataset.value || '').trim()
        });
        Store.user = res.user;
        if (msg) msg.innerHTML = `<span style="color:var(--teal);font-weight:700">اتحفظ: ${esc([res.user.gov, res.user.city, res.user.village].filter(Boolean).join(' · ') || '—')}</span>`;
        toast(LANG === 'ar' ? 'اتحفظ' : 'Saved');
        render();
      } catch (e) {
        if (msg) msg.innerHTML = `<span style="color:var(--rust);font-weight:700">${esc(e.message || t('error_generic'))}</span>`;
        save.disabled = false;
      }
    });
    const ad = $('#avatarDelete');
    if (ad) ad.addEventListener('click', async () => {
      if (!confirm(LANG === 'ar' ? 'هتحذف صورة حسابك نهائيًا. متأكد؟' : 'Delete your profile photo?')) return;
      ad.disabled = true;
      try {
        const res = await API.del('/me/avatar');
        if (res && res.user) Store.user = res.user;
        toast(LANG === 'ar' ? 'الصورة اتحذفت' : 'Photo deleted');
        render();
      } catch (e) { ad.disabled = false; toast(e.message || 'حصلت مشكلة'); }
    });
    const fd = $('#faceDelete');
    if (fd) fd.addEventListener('click', async () => {
      if (!confirm(LANG === 'ar' ? 'هتحذف وصف الوش نهائيًا. متأكد؟' : 'Delete face data?')) return;
      try { await API.del('/me/face'); toast(LANG === 'ar' ? 'بيانات الوش اتحذفت' : 'Deleted'); render(); }
      catch (e) { toast(e.message || 'حصلت مشكلة'); }
    });
    const btn = $('#profileLogout');
    if (btn) btn.addEventListener('click', async () => {
      await API.post('/auth/logout');
      Store.user = null; Store.unread = 0;
      paintSession();
      toast(t('auth_logout_done'));
      location.hash = '#/';
      render();
    });
  }
};

/* ---------------- handover + scan ---------------- */
views.handover = {
  title: 'تأكيد التسليم | دَوَّر',
  async render(){
    if (!Store.user) return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px"><div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2><div style="margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent(location.hash)}">${t('nav_login')}</a></div></div></div></section>`;
    const id = state.route.params[0];
    let data;
    try { data = await API.get('/threads/' + encodeURIComponent(id)); }
    catch (e) { return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('qr', t('no_msgs'))}</div></section>`; }
    const th = data.thread;
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 30px)">
      <div class="wrap" style="max-width:640px">
        <a href="#/thread/${th.id}" class="btn btn-ghost btn-sm" style="margin-bottom:14px">${icon('arrow')} ${t('msgs_title')}</a>
        <span class="eyebrow">${LANG === 'ar' ? 'التسليم' : 'Handover'}</span>
        <h1 class="h1" style="font-size:clamp(26px,3.6vw,40px)">${t('handover_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('handover_lead')}</p>
        <div class="qr-card" style="margin-top:22px" id="qrCard">
          <p class="hint">${th.handover_code ? t('handover_wait') : t('handover_start')}</p>
          <button class="btn btn-primary" id="genBtn">${icon('qr')} ${th.handover_code ? t('handover_scan') : t('handover_start')}</button>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
          <a class="btn btn-teal" href="#/scan/${th.id}">${icon('camera')} ${t('handover_confirm')}</a>
        </div>
        <p class="hint" style="margin-top:12px">${t('camera_note')}</p>
      </div>
    </section>`;
  },
  after(){
    const id = state.route.params[0];
    const gen = $('#genBtn');
    if (!gen) return;
    gen.addEventListener('click', async () => {
      try {
        const res = await API.post(`/threads/${encodeURIComponent(id)}/handover`, {});
        const payload = `DAWWER|${id}|${res.code}`;
        const qr = qrcode(0, 'M');
        qr.addData(payload);
        qr.make();
        $('#qrCard').innerHTML = `
          <div>${qr.createSvgTag({cellSize: 6, margin: 2, scalable: true})}</div>
          <div class="hint">${t('handover_code')}</div>
          <div class="qr-code">${res.code}</div>
          <p class="hint">${t('handover_wait')}</p>`;
      } catch (e) { toast(e.message || t('error_generic')); }
    });
  }
};

views.scan = {
  title: 'مسح كود التسليم | دَوَّر',
  async render(){
    if (!Store.user) return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px"><div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2><div style="margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent(location.hash)}">${t('nav_login')}</a></div></div></div></section>`;
    const id = state.route.params[0];
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 30px)">
      <div class="wrap" style="max-width:560px">
        <a href="#/handover/${id}" class="btn btn-ghost btn-sm" style="margin-bottom:14px">${icon('arrow')} ${t('back_to')}</a>
        <h1 class="h1" style="font-size:clamp(24px,3.4vw,36px)">${t('handover_scan')}</h1>
        <div class="scan-box" style="margin-top:20px"><video id="scanVideo" playsinline muted></video><div class="scan-frame"></div></div>
        <p class="hint" id="scanMsg" style="margin-top:12px">${t('camera_note')}</p>
        <label class="btn btn-ghost btn-sm" for="qrFile" style="cursor:pointer;margin-top:12px">${icon('upload')} ${t('upload_qr')}</label>
        <input id="qrFile" type="file" accept="image/*" style="display:none" />
        <div class="form-card" style="margin-top:18px">
          <label class="fl" for="manualCode">${t('handover_code')}</label>
          <div style="display:flex;gap:10px">
            <input class="input" id="manualCode" placeholder="DWR-0000" style="text-transform:uppercase" />
            <button class="btn btn-primary" id="manualBtn">${t('handover_confirm')}</button>
          </div>
          <p class="hint" id="manualMsg" style="margin-top:10px"></p>
        </div>
      </div>
    </section>`;
  },
  after(){
    const id = state.route.params[0];
    const video = $('#scanVideo');
    const msg = $('#scanMsg');
    let stream = null, raf = null, stopFlag = false;
    const stop = () => { stopFlag = true; if (raf) cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); };
    state.scanning = {stop};

    /* face check right before confirming the handover (if the user enrolled a face) */
    const captureFace = async () => {
      let status = {enrolled: false};
      try { status = await API.get('/me/face'); } catch (e) {}
      if (!status.enrolled) return null;
      stop();
      const box = document.createElement('div');
      box.className = 'form-card';
      box.style.marginTop = '16px';
      box.innerHTML = `<b>${LANG === 'ar' ? 'تأكيد الوش قبل التسليم' : 'Face check'}</b>
        <div class="face-stage" style="margin-top:10px"><video id="hFaceVideo" autoplay playsinline muted></video><div class="face-ring"></div></div>
        <p class="hint" id="hFaceStatus">${LANG === 'ar' ? 'خلّي وشك في النص وارمش مرة.' : 'Look at the camera.'}</p>
        <button class="btn btn-primary btn-sm" id="hFaceStart">${icon('camera')} ${LANG === 'ar' ? 'ابدأ' : 'Start'}</button>`;
      document.querySelector('#manualMsg').after(box);
      return new Promise((resolve) => {
        const start = box.querySelector('#hFaceStart');
        const st = box.querySelector('#hFaceStatus');
        start.addEventListener('click', () => {
          start.disabled = true;
          DAWWER_FACE.start({
            video: box.querySelector('#hFaceVideo'),
            status: st,
            onDone: (desc) => resolve(desc),
            onError: (m) => { st.textContent = m; start.disabled = false; }
          });
        });
      });
    };

    const confirm = async (code) => {
      try {
        const descriptor = await captureFace();
        const body = {code};
        if (descriptor) body.descriptor = descriptor;
        await API.post(`/threads/${encodeURIComponent(id)}/handover/confirm`, body);
        stop();
        toast(t('handover_done'));
        location.hash = `#/thread/${id}`;
      } catch (e) {
        msg.textContent = e.status === 403 ? (LANG === 'ar' ? 'الكود غلط أو الوش مش مطابق.' : 'Wrong code or face mismatch.') : (e.message || t('error_generic'));
      }
    };
    const tryPayload = (raw) => {
      const parts = String(raw || '').split('|');
      if (parts[0] !== 'DAWWER' || parts.length < 3) return false;
      confirm(parts[2].trim());
      return true;
    };
    const loop = () => {
      if (stopFlag) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA && window.jsQR) {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = jsQR(img.data, img.width, img.height, {inversionAttempts: 'dontInvert'});
        if (found && found.data) { stop(); tryPayload(found.data); return; }
      }
      raf = requestAnimationFrame(loop);
    };
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}})
        .then(s => { stream = s; video.srcObject = s; video.play(); loop(); })
        .catch(() => { msg.textContent = t('camera_note'); });
    }
    $('#qrFile').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width; canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = window.jsQR ? jsQR(data.data, data.width, data.height) : null;
        if (found && found.data) tryPayload(found.data);
        else msg.textContent = LANG === 'ar' ? 'مفيش كود في الصورة.' : 'No QR code in that image.';
      };
      img.src = URL.createObjectURL(file);
    });
    $('#manualBtn').addEventListener('click', () => {
      const code = $('#manualCode').value.trim().toUpperCase();
      if (!code) return;
      confirm(code);
    });
  }
};

/* ---------------- admin ---------------- */
views.admin = {
  title: 'الإدارة | دَوَّر',
  async render(){
    let sess = {setup_required: false, admin: null};
    try { sess = await API.get('/admin/session'); } catch (e) {}
    const back = encodeURIComponent('#/admin');
    if (sess.setup_required) {
      return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:520px">
        <div class="form-card" style="display:grid;gap:14px">
          <span class="eyebrow">${LANG === 'ar' ? 'أول مرة' : 'First time'}</span>
          <h1 class="h1" style="font-size:clamp(24px,4vw,32px)">${LANG === 'ar' ? 'إعداد حساب الأدمن' : 'Set up admin'}</h1>
          <p class="hint">${LANG === 'ar' ? 'الحساب ده منفصل تمامًا عن حسابات المستخدمين وجوجل. الباسورد بيتخزن مشفّر (PBKDF2-SHA256) ومحدش يقدر يقراه — حتى إحنا.' : 'Separate admin account.'}</p>
          <div><label class="fl" for="suUser">${LANG === 'ar' ? 'اسم المستخدم' : 'Username'}</label><input class="input" id="suUser" dir="ltr" autocomplete="username" /></div>
          <div><label class="fl" for="suPass">${LANG === 'ar' ? 'الباسورد (10 حروف على الأقل)' : 'Password'}</label><input class="input" id="suPass" type="password" dir="ltr" autocomplete="new-password" /></div>
          <div><label class="fl" for="suPass2">${LANG === 'ar' ? 'أكد الباسورد' : 'Confirm'}</label><input class="input" id="suPass2" type="password" dir="ltr" autocomplete="new-password" /></div>
          <button class="btn btn-primary" id="suBtn">${LANG === 'ar' ? 'إنشاء حساب الأدمن' : 'Create admin'}</button>
          <p class="hint" id="suMsg"></p>
        </div></div></section>`;
    }
    if (!sess.admin) {
      return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:480px">
        <div class="form-card" style="display:grid;gap:14px">
          <span class="eyebrow">${LANG === 'ar' ? 'دخول الإدارة' : 'Admin sign in'}</span>
          <h1 class="h1" style="font-size:clamp(24px,4vw,32px)">${LANG === 'ar' ? 'لوحة الإدارة' : 'Admin panel'}</h1>
          <div><label class="fl" for="adUser">${LANG === 'ar' ? 'اسم المستخدم' : 'Username'}</label><input class="input" id="adUser" dir="ltr" autocomplete="username" /></div>
          <div><label class="fl" for="adPass">${LANG === 'ar' ? 'الباسورد' : 'Password'}</label><input class="input" id="adPass" type="password" dir="ltr" autocomplete="current-password" /></div>
          <button class="btn btn-primary" id="adLogin">${LANG === 'ar' ? 'دخول' : 'Sign in'}</button>
          <p class="hint" id="adMsg"></p>
          <a class="hint" href="#/">${LANG === 'ar' ? 'رجوع للموقع' : 'Back to site'}</a>
        </div></div></section>`;
    }
    const tab = state.route.query.tab || 'reports';
    const q = state.route.query.q || '';
    const tabs = [
      ['reports', LANG === 'ar' ? 'البلاغات' : 'Reports'],
      ['users', LANG === 'ar' ? 'المستخدمين' : 'Users'],
      ['content', LANG === 'ar' ? 'المحتوى' : 'Content'],
      ['threads', LANG === 'ar' ? 'المحادثات' : 'Chats'],
      ['audit', LANG === 'ar' ? 'السجل' : 'Audit']
    ];
    let body = '';
    if (tab === 'reports') {
      let rows = [];
      try { rows = (await API.get(`/admin/reports?q=${encodeURIComponent(q)}${state.route.query.status ? '&status=' + state.route.query.status : ''}${state.route.query.moderation ? '&moderation=' + state.route.query.moderation : ''}`)).reports; } catch (e) {}
      body = `<div class="admin-bar">
          <input class="input" id="aSearch" placeholder="${LANG === 'ar' ? 'دوّر بعنوان أو كود…' : 'Search title or code'}" value="${esc(q)}" />
          <select class="select" id="aStatus"><option value="">${LANG === 'ar' ? 'كل الحالات' : 'All status'}</option><option value="open" ${state.route.query.status === 'open' ? 'selected' : ''}>${LANG === 'ar' ? 'مفتوح' : 'open'}</option><option value="closed" ${state.route.query.status === 'closed' ? 'selected' : ''}>${LANG === 'ar' ? 'مقفول' : 'closed'}</option></select>
          <select class="select" id="aMod"><option value="">${LANG === 'ar' ? 'كل الظهور' : 'All'}</option><option value="ok" ${state.route.query.moderation === 'ok' ? 'selected' : ''}>${LANG === 'ar' ? 'ظاهر' : 'visible'}</option><option value="hidden" ${state.route.query.moderation === 'hidden' ? 'selected' : ''}>${LANG === 'ar' ? 'مخفي' : 'hidden'}</option></select>
        </div>
        <div class="admin-table">${rows.length ? rows.map(r => `
          <div class="admin-row">
            <img src="${photoOf(r)}" alt="" />
            <div style="flex:1;min-width:150px">
              <b>${esc(r.title)}</b>
              <div class="hint">${esc(r.code || '')} · ${esc(r.gov || '')} ${esc(r.city || '')} · ${esc(catName(r.category))}</div>
              <div class="hint">${r.kind === 'lost' ? t('filter_lost') : t('filter_found')} · ${r.status} · ${r.moderation} · ${r.threads} ${LANG === 'ar' ? 'محادثة' : 'chats'}</div>
            </div>
            <div class="admin-actions">
              <a class="btn btn-ghost btn-sm" href="#/item/${r.id}">${t('view')}</a>
              <button class="btn btn-ghost btn-sm" data-edit="${r.id}">${LANG === 'ar' ? 'تعديل' : 'Edit'}</button>
              <button class="btn btn-ghost btn-sm" data-hide="${r.id}" data-mod="${r.moderation === 'hidden' ? 'ok' : 'hidden'}">${r.moderation === 'hidden' ? (LANG === 'ar' ? 'إرجاع' : 'Restore') : (LANG === 'ar' ? 'إخفاء' : 'Hide')}</button>
              <button class="btn btn-ghost btn-sm" data-close="${r.id}" data-status="${r.status === 'closed' ? 'open' : 'closed'}">${r.status === 'closed' ? (LANG === 'ar' ? 'فتح' : 'Open') : (LANG === 'ar' ? 'إغلاق' : 'Close')}</button>
              <button class="btn btn-ghost btn-sm" style="color:var(--rust)" data-del="${r.id}">${LANG === 'ar' ? 'حذف' : 'Delete'}</button>
            </div>
          </div>`).join('') : emptyState('docs', LANG === 'ar' ? 'مفيش بلاغات مطابقة' : 'No reports')}</div>`;
    } else if (tab === 'users') {
      let rows = [];
      try { rows = (await API.get(`/admin/users?q=${encodeURIComponent(q)}`)).users; } catch (e) {}
      body = `<div class="admin-bar"><input class="input" id="aSearch" placeholder="${LANG === 'ar' ? 'دوّر باسم المستخدم…' : 'Search users'}" value="${esc(q)}" /></div>
        <div class="admin-table">${rows.map(u => `
          <div class="admin-row">
            <span class="avatar">${esc((u.display_name || 'D').slice(0, 1))}</span>
            <div style="flex:1;min-width:150px">
              <b>${esc(u.display_name)}</b>
              <div class="hint" dir="ltr">@${esc(u.handle)}${u.email ? ' · ' + esc(u.email) : ''}</div>
              <div class="hint">${u.role} · ${u.reports} ${LANG === 'ar' ? 'بلاغ' : 'reports'}${u.disabled ? ' · ' + (LANG === 'ar' ? 'موقوف' : 'disabled') : ''}${u.google ? ' · Google' : ''}</div>
            </div>
            <div class="admin-actions">
              <button class="btn btn-ghost btn-sm" data-role="${u.id}" data-next="${u.role === 'admin' ? 'user' : 'admin'}">${u.role === 'admin' ? (LANG === 'ar' ? 'خلّيه مستخدم' : 'Make user') : (LANG === 'ar' ? 'خلّيه أدمن' : 'Make admin')}</button>
              <button class="btn btn-ghost btn-sm" data-dis="${u.id}" data-next="${u.disabled ? 0 : 1}">${u.disabled ? (LANG === 'ar' ? 'تفعيل' : 'Enable') : (LANG === 'ar' ? 'إيقاف' : 'Disable')}</button>
              <button class="btn btn-ghost btn-sm" style="color:var(--rust)" data-udel="${u.id}">${LANG === 'ar' ? 'حذف' : 'Delete'}</button>
            </div>
          </div>`).join('')}</div>`;
    } else if (tab === 'content') {
      let content = [];
      try { content = (await API.get('/admin/content')).content; } catch (e) {}
      const map = {}; content.forEach(c => { map[c.k] = c.v; });
      const fields = [
        ['about_lead', LANG === 'ar' ? 'نص صفحة عن المنصة' : 'About lead'],
        ['how_lead', LANG === 'ar' ? 'نص صفحة إزاي بيشتغل' : 'How it works lead'],
        ['footer_about', LANG === 'ar' ? 'نص الفوتر' : 'Footer text'],
        ['empty_reports', LANG === 'ar' ? 'رسالة مفيش بلاغات' : 'Empty reports'],
        ['notice_banner', LANG === 'ar' ? 'شريط تنبيه فوق الموقع' : 'Top banner']
      ];
      body = `<div class="form-card" style="display:grid;gap:14px">
        ${fields.map(([k, label]) => `<div><label class="fl">${label}</label>
          <textarea class="textarea" data-content="${k}" maxlength="2000" placeholder="${LANG === 'ar' ? 'اكتب النص اللي يظهر للناس…' : ''}">${esc(map[k] || '')}</textarea></div>`).join('')}
        <button class="btn btn-primary" id="saveContent">${LANG === 'ar' ? 'احفظ المحتوى' : 'Save content'}</button>
        <p class="hint">${LANG === 'ar' ? 'المحتوى بيتخزن في D1 وبيظهر للناس على طول من غير نشر كود.' : 'Stored in D1, shown live.'}</p>
      </div>`;
    } else if (tab === 'threads') {
      let rows = [];
      try { rows = (await API.get('/admin/threads')).threads; } catch (e) {}
      body = `<div class="admin-table">${rows.map(t2 => `
        <div class="admin-row">
          <div style="flex:1;min-width:160px">
            <b dir="ltr">${esc(t2.id)}</b>
            <div class="hint">${t2.msgs} ${LANG === 'ar' ? 'رسالة' : 'messages'} · ${t2.status} · ${t2.verified ? (LANG === 'ar' ? 'متحقق' : 'verified') : (LANG === 'ar' ? 'مش متحقق' : 'not verified')}</div>
            <div class="hint">${esc((t2.last_body || '').slice(0, 80))}</div>
          </div>
          <div class="admin-actions">
            <a class="btn btn-ghost btn-sm" href="#/thread/${t2.id}">${LANG === 'ar' ? 'افتح' : 'Open'}</a>
            <button class="btn btn-ghost btn-sm" data-tclose="${t2.id}">${LANG === 'ar' ? 'إغلاق المحادثة' : 'Close chat'}</button>
          </div>
        </div>`).join('') || emptyState('chat', LANG === 'ar' ? 'مفيش محادثات' : 'No chats')}</div>`;
    } else {
      let rows = [];
      try { rows = (await API.get('/admin/audit')).log; } catch (e) {}
      body = `<div class="admin-table">${rows.map(a => `
        <div class="admin-row"><div style="flex:1"><b dir="ltr">${esc(a.action)}</b>
          <div class="hint">@${esc(a.handle || '')} · ${esc(a.target || '')} · ${fmtDate(a.created_at)}</div>
          <div class="hint">${esc(a.detail || '')}</div></div></div>`).join('') || emptyState('docs', LANG === 'ar' ? 'السجل فاضي' : 'Empty log')}</div>`;
    }
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 28px)">
      <div class="wrap" style="max-width:1000px">
        <span class="eyebrow">${LANG === 'ar' ? 'لوحة التحكم' : 'Control panel'}</span>
        <h1 class="h1" style="font-size:clamp(26px,4vw,38px)">${LANG === 'ar' ? 'الإدارة' : 'Admin'}</h1>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <span class="hint">${LANG === 'ar' ? 'مسجل كأدمن:' : 'Signed in as'} <b>${esc(sess.admin.username)}</b></span>
          <button class="btn btn-ghost btn-sm" id="adminLogout">${LANG === 'ar' ? 'خروج' : 'Sign out'}</button>
        </div>
        <div class="admin-tabs">
          ${tabs.map(([id, label]) => `<a href="#/admin?tab=${id}" class="${tab === id ? 'is-on' : ''}">${label}</a>`).join('')}
        </div>
        ${body}
      </div>
    </section>`;
  },
  after(){
    const suBtn = $('#suBtn');
    if (suBtn) suBtn.addEventListener('click', async () => {
      const msg = $('#suMsg');
      const username = $('#suUser').value.trim();
      const pass = $('#suPass').value;
      if ($('#suPass2').value !== pass) { msg.innerHTML = '<span style="color:var(--rust);font-weight:700">الباسورد مش متطابق.</span>'; return; }
      suBtn.disabled = true;
      try {
        await API.post('/admin/setup', {username, password: pass});
        toast('اتعمل حساب الأدمن');
        render();
      } catch (e) {
        msg.innerHTML = `<span style="color:var(--rust);font-weight:700">${esc(e.message || 'حصلت مشكلة')}</span>`;
        suBtn.disabled = false;
      }
    });
    const adLogin = $('#adLogin');
    if (adLogin) adLogin.addEventListener('click', async () => {
      const msg = $('#adMsg');
      adLogin.disabled = true;
      try {
        await API.post('/admin/login', {username: $('#adUser').value.trim(), password: $('#adPass').value});
        render();
      } catch (e) {
        msg.innerHTML = `<span style="color:var(--rust);font-weight:700">${esc(e.message || 'حصلت مشكلة')}</span>`;
        adLogin.disabled = false;
      }
    });
    const adOut = $('#adminLogout');
    if (adOut) adOut.addEventListener('click', async () => {
      try { await API.post('/admin/logout'); } catch (e) {}
      location.hash = '#/';
      render();
    });
    const tab = state.route.query.tab || 'reports';
    const go = (patch) => {
      const qs = new URLSearchParams(Object.assign({tab}, state.route.query, patch));
      location.hash = '#/admin?' + qs.toString();
    };
    const search = $('#aSearch');
    if (search) {
      search.addEventListener('keydown', e => { if (e.key === 'Enter') go({q: search.value.trim()}); });
      search.addEventListener('change', () => go({q: search.value.trim()}));
    }
    const st = $('#aStatus'); if (st) st.addEventListener('change', () => go({status: st.value}));
    const md = $('#aMod'); if (md) md.addEventListener('change', () => go({moderation: md.value}));

    $$('[data-edit]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.edit;
      const title = prompt('العنوان الجديد:', '');
      if (title === null) return;
      const desc = prompt('الوصف الجديد (سيبها فاضية لو مش عايز تغيّر):', '');
      const body = {};
      if (title.trim()) body.title = title.trim();
      if (desc && desc.trim()) body.description = desc.trim();
      if (!Object.keys(body).length) return;
      try { await API.post('/admin/reports/' + id, body); toast('اتحفظ'); render(); }
      catch (e) { toast(e.message || 'حصلت مشكلة'); }
    }));
    $$('[data-hide]').forEach(b => b.addEventListener('click', async () => {
      try { await API.post('/admin/reports/' + b.dataset.hide, {moderation: b.dataset.mod}); toast('اتغيّر'); render(); }
      catch (e) { toast(e.message || 'حصلت مشكلة'); }
    }));
    $$('[data-close]').forEach(b => b.addEventListener('click', async () => {
      try { await API.post('/admin/reports/' + b.dataset.close, {status: b.dataset.status}); toast('اتغيّر'); render(); }
      catch (e) { toast(e.message || 'حصلت مشكلة'); }
    }));
    $$('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm(LANG === 'ar' ? 'هتحذف البلاغ نهائيًا مع أسئلته وصوره. متأكد؟' : 'Delete this report for good?')) return;
      try { await API.del('/admin/reports/' + b.dataset.del); toast('اتحذف'); render(); }
      catch (e) { toast(e.message || 'حصلت مشكلة'); }
    }));
    $$('[data-role]').forEach(b => b.addEventListener('click', async () => {
      try { await API.post('/admin/users/' + b.dataset.role, {role: b.dataset.next}); toast('اتغيّر الدور'); render(); }
      catch (e) { toast(e.message || 'حصلت مشكلة'); }
    }));
    $$('[data-dis]').forEach(b => b.addEventListener('click', async () => {
      try { await API.post('/admin/users/' + b.dataset.dis, {disabled: b.dataset.next === '1'}); toast('اتغيّر'); render(); }
      catch (e) { toast(e.message || 'حصلت مشكلة'); }
    }));
    $$('[data-udel]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm(LANG === 'ar' ? 'هتحذف الحساب نهائيًا. متأكد؟' : 'Delete this account?')) return;
      try { await API.del('/admin/users/' + b.dataset.udel); toast('اتحذف'); render(); }
      catch (e) { toast(e.message || 'حصلت مشكلة'); }
    }));
    $$('[data-tclose]').forEach(b => b.addEventListener('click', async () => {
      try { await API.post('/admin/threads/' + b.dataset.tclose + '/close', {}); toast('اتقفلت'); render(); }
      catch (e) { toast(e.message || 'حصلت مشكلة'); }
    }));
    const saveContent = $('#saveContent');
    if (saveContent) saveContent.addEventListener('click', async () => {
      saveContent.disabled = true;
      try {
        for (const el of $$('[data-content]')) {
          await API.post('/admin/content', {key: el.dataset.content, value: el.value});
        }
        toast('المحتوى اتحفظ');
      } catch (e) { toast(e.message || 'حصلت مشكلة'); }
      saveContent.disabled = false;
    });
  }
};

/* ---------------- face verification (camera, on-device) ---------------- */
views.face = {
  title: 'تحقق الوش | دَوَّر',
  async render(){
    if (!Store.user) return `<section class="section" style="padding-top:calc(var(--nav-h) + 50px)"><div class="wrap" style="max-width:620px"><div class="form-card" style="text-align:center"><h2 class="h2" style="font-size:24px">${t('auth_need')}</h2><div style="margin-top:18px"><a class="btn btn-primary" href="#/login?next=${encodeURIComponent('#/face')}">${t('nav_login')}</a></div></div></div></section>`;
    const mode = state.route.query.mode === 'test' ? 'test' : 'enroll';
    let status = {enrolled: false};
    try { status = await API.get('/me/face'); } catch (e) {}
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 28px)">
      <div class="wrap" style="max-width:620px">
        <span class="eyebrow">${LANG === 'ar' ? 'الأمان' : 'Safety'}</span>
        <h1 class="h1" style="font-size:clamp(26px,4vw,38px)">${mode === 'test' ? (LANG === 'ar' ? 'جرّب الكاميرا' : 'Test the camera') : (LANG === 'ar' ? 'سجّل وشك' : 'Register your face')}</h1>
        <p class="lead" style="margin-top:10px">${LANG === 'ar' ? 'بناخد صورة حية من الكاميرا الأمامية ونتأكد إن فيه وش واحد وإنك مش صورة. الوش بيتحوّل لوصف رياضي (أرقام) وده اللي بيتخزن — مش الصورة نفسها.' : 'We capture a live frame from the front camera.'}</p>

        <div class="form-card" style="margin-top:18px;display:grid;gap:14px">
          <div class="face-consent">
            <b>${LANG === 'ar' ? 'موافقة صريحة' : 'Consent'}</b>
            <p class="hint">${LANG === 'ar' ? 'التحقق ده على مستوى المنتج بس — يعني بيساعد يقلل الانتحال، ومش تحقق هوية حكومي ولا بياخد مكانه. بنخزّن وصف رياضي لوشك (أرقام) على السيرفر. وكمان بنحفظ اللقطة اللي بتاخدها كصورة لحسابك (مربعة ومصغّرة، أقصى حاجة 320 كيلوبايت) وبتظهر للناس اللي بتتكلم معاهم في المحادثات. تقدر تحذف صورة الحساب أو بيانات الوش في أي وقت من صفحة حسابك، والصورة مش بتتقدّم من رابط عام مفتوح — لازم تكون داخل بحساب.' : 'Product-level check only, not government ID. Your capture is also saved as your account photo (square, max 320 KB) and shown to people you chat with. You can delete it anytime from your account page; it is served only to signed-in users.'}</p>
            <label class="face-check"><input type="checkbox" id="faceConsent" ${mode === 'test' ? 'checked' : ''} /> <span>${LANG === 'ar' ? 'موافق على استخدام الكاميرا وتخزين وصف الوش' : 'I agree'}</span></label>
          </div>

          <div class="face-stage">
            <video id="faceVideo" autoplay playsinline muted></video>
            <img id="facePreview" alt="" hidden />
            <div class="face-ring" aria-hidden="true"></div>
          </div>
          <p class="hint" id="faceStatus">${LANG === 'ar' ? 'اضغط "ابدأ" وخلّي وشك في النص.' : 'Press start.'}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary" id="faceStart">${icon('camera')} ${LANG === 'ar' ? 'ابدأ' : 'Start'}</button>
            <button class="btn btn-teal" id="faceCapture" hidden disabled>${LANG === 'ar' ? 'التقط الصورة' : 'Take photo'}</button>
            <button class="btn btn-primary" id="faceUse" hidden>${LANG === 'ar' ? 'استخدم الصورة' : 'Use photo'}</button>
            <button class="btn btn-ghost" id="faceAgain" hidden>${LANG === 'ar' ? 'التقط تاني' : 'Retake'}</button>
            <button class="btn btn-ghost" id="faceRetry" hidden>${LANG === 'ar' ? 'جرّب تاني' : 'Retry'}</button>
            <a class="btn btn-ghost" href="#/profile">${LANG === 'ar' ? 'رجوع لحسابي' : 'Back'}</a>
          </div>
          <p class="hint">${status.enrolled ? (LANG === 'ar' ? 'عندك وصف وش متسجل بالفعل — أي تسجيل جديد بيستبدله.' : 'Already enrolled.') : ''}</p>
        </div>
      </div>
    </section>`;
  },
  after(){
    const mode = state.route.query.mode === 'test' ? 'test' : 'enroll';
    const video = $('#faceVideo');
    const statusEl = $('#faceStatus');
    const startBtn = $('#faceStart');
    const retryBtn = $('#faceRetry');
    if (!video || !startBtn) return;
    let ctrl = null;

    const captureBtn = $('#faceCapture');
    const useBtn = $('#faceUse');
    const againBtn = $('#faceAgain');
    const preview = $('#facePreview');
    let pending = null;

    const begin = () => {
      if (!DAWWER_FACE) { statusEl.textContent = 'مكتبة الكشف مش موجودة، حدّث الصفحة وجرّب تاني.'; return; }
      if (mode !== 'test' && !$('#faceConsent').checked) { statusEl.textContent = 'لازم توافق الأول على استخدام الكاميرا.'; return; }
      startBtn.disabled = true;
      retryBtn.hidden = true;
      ctrl = DAWWER_FACE.start({
        video,
        status: statusEl,
        onReady: (ok) => { if (ctrl) { captureBtn.hidden = false; captureBtn.disabled = !ok; } },
        onDone: async (descriptor) => {
          statusEl.textContent = 'بنتأكد من الوش…';
          captureBtn.hidden = true; useBtn.hidden = true; againBtn.hidden = true;
          try {
            if (mode === 'test') {
              const res = await API.post('/me/face/check', {descriptor});
              statusEl.innerHTML = res.match
                ? `<b style="color:var(--teal)">تمام — ده نفس الوش المسجل ✅ (فرق ${res.distance})</b>`
                : `<b style="color:var(--rust)">الوش ده مش مطابق للوش المسجل (فرق ${res.distance})</b>`;
              startBtn.disabled = false;
              retryBtn.hidden = false;
            } else {
              await API.post('/me/face', {descriptor, consent: true});
              if (pending && pending.avatar) {
                try { const r = await API.post('/me/avatar', {dataUrl: pending.avatar}); if (r && r.user) Store.user = r.user; } catch (e) {}
              }
              toast('وشك اتسجل');
              location.hash = '#/profile';
            }
          } catch (e) {
            statusEl.innerHTML = `<span style="color:var(--rust);font-weight:700">${esc(e.message || 'حصلت مشكلة، جرّب تاني')}</span>`;
            startBtn.disabled = false;
            retryBtn.hidden = false;
          }
        },
        onError: (msg) => {
          statusEl.innerHTML = `<span style="color:var(--rust);font-weight:700">${esc(msg)}</span>`;
          startBtn.disabled = false;
          retryBtn.hidden = false;
        }
      });
    };

    startBtn.addEventListener('click', begin);
    retryBtn.addEventListener('click', begin);
    if (captureBtn) captureBtn.addEventListener('click', () => {
      const shot = ctrl && ctrl.capture();
      if (!shot) { statusEl.textContent = 'مفيش وش واضح، جرّب تاني في نور أحسن.'; return; }
      pending = {descriptor: shot.descriptor, avatar: shot.avatar};
      if (shot.snapshot) { preview.src = shot.snapshot; preview.hidden = false; }
      captureBtn.hidden = true;
      useBtn.hidden = false;
      againBtn.hidden = false;
      statusEl.textContent = 'شوف الصورة — لو مظبوطة دوس "استخدم الصورة".';
    });
    if (useBtn) useBtn.addEventListener('click', async () => {
      if (!pending) return;
      useBtn.disabled = true;
      const descriptor = pending.descriptor;
      const avatarShot = pending.avatar;
      statusEl.textContent = 'بنتأكد من الوش…';
      try {
        if (mode === 'test') {
          const res = await API.post('/me/face/check', {descriptor});
          statusEl.innerHTML = res.match
            ? `<b style="color:var(--teal)">تمام — ده نفس الوش المسجل ✅ (فرق ${res.distance})</b>`
            : `<b style="color:var(--rust)">الوش ده مش مطابق للوش المسجل (فرق ${res.distance})</b>`;
        } else {
          await API.post('/me/face', {descriptor, consent: true});
          if (avatarShot) {
            try { const r = await API.post('/me/avatar', {dataUrl: avatarShot}); if (r && r.user) Store.user = r.user; } catch (e) {}
          }
          toast('وشك اتسجل وصورتك اتحفظت');
          location.hash = '#/profile';
          return;
        }
      } catch (e) {
        statusEl.innerHTML = `<span style="color:var(--rust);font-weight:700">${esc(e.message || 'حصلت مشكلة، جرّب تاني')}</span>`;
      }
      useBtn.disabled = false;
    });
    if (againBtn) againBtn.addEventListener('click', () => {
      pending = null;
      preview.hidden = true; preview.removeAttribute('src');
      useBtn.hidden = true; againBtn.hidden = true; captureBtn.hidden = false;
      if (ctrl) ctrl.resume();
      statusEl.textContent = 'خلّي وشك في النص جوه الدايرة…';
    });
    window.addEventListener('hashchange', () => { if (ctrl) ctrl.stop(); }, {once: true});
  }
};
