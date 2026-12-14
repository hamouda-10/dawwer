/* ============ DAWWER — auth, messages, my reports, notifications, handover, admin ============ */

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
              <img src="${th.report.photo || './assets/img/item-other.jpg'}" alt="" />
              <div class="body">
                <span class="title">${esc(th.other.name)} · ${catName(th.report.category)}</span>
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
            <span class="avatar">${esc((data.other.display_name || 'D').slice(0, 1))}</span>
            <div style="flex:1">
              <b style="font-size:15px">${esc(data.other.display_name)}</b>
              <div class="hint">${esc(data.other_report ? data.other_report.title : '')}${data.other.rating ? ` · ★ ${data.other.rating}` : ''}</div>
            </div>
            <span class="pill pill-gold">${th.score}% ${t('score')}</span>
            <span class="pill ${closed ? 'pill-found' : 'pill-neutral'}">${closed ? t('status_closed') : t('status_open')}</span>
          </div>
          <div class="msgs" id="msgs">
            ${data.messages.map(m => {
              const cls = m.kind === 'system' ? 'sys' : (m.user_id === Store.user.id ? 'me' : 'them');
              const time = new Date(m.created_at).toLocaleTimeString(LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {hour: '2-digit', minute: '2-digit'});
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
          </div>`}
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
            <div style="width:56px;height:56px;border-radius:50%;background:var(--teal,#12433f);color:#fff;display:grid;place-items:center;font-weight:800;font-size:20px">${esc((u.display_name || u.handle || '?').trim().charAt(0))}</div>
            <div style="min-width:0">
              <b style="font-size:17px;display:block">${esc(u.display_name)}</b>
              <span class="hint" dir="ltr">@${esc(u.handle)}${u.email ? ' · ' + esc(u.email) : ''}</span>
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
      save.disabled = true;
      try {
        const res = await API.patch('/auth/me', {
          display_name: $('#pName').value.trim(),
          gov: ($('#pGov').dataset.value || '').trim(), city: ($('#pCity').dataset.value || '').trim(), village: ($('#pVillage').dataset.value || '').trim()
        });
        Store.user = res.user;
        toast(LANG === 'ar' ? 'اتحفظ' : 'Saved');
        if (!res.user.gov && msg) msg.textContent = LANG === 'ar' ? 'لسه محتاج تختار المحافظة.' : 'Pick a governorate to finish.';
        render();
      } catch (e) {
        if (msg) msg.innerHTML = `<span style="color:var(--rust);font-weight:700">${esc(e.message || t('error_generic'))}</span>`;
        save.disabled = false;
      }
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

    const confirm = async (code) => {
      try {
        await API.post(`/threads/${encodeURIComponent(id)}/handover/confirm`, {code});
        stop();
        toast(t('handover_done'));
        location.hash = `#/thread/${id}`;
      } catch (e) {
        msg.textContent = e.status === 403 ? (LANG === 'ar' ? 'الكود غلط.' : 'Wrong code.') : (e.message || t('error_generic'));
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
    if (!Store.user || Store.user.role !== 'admin') {
      return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('shield', t('admin_need'), `<a class="btn btn-teal btn-sm" href="#/">${t('back_home')}</a>`)}</div></section>`;
    }
    let data;
    try { data = await API.get('/admin/overview'); }
    catch (e) { return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('shield', t('admin_need'))}</div></section>`; }
    const s = data.stats;
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap" style="max-width:1000px">
        <span class="eyebrow">${LANG === 'ar' ? 'المراجعة' : 'Moderation'}</span>
        <h1 class="h1" style="font-size:clamp(28px,4vw,40px)">${t('admin_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('admin_lead')}</p>
        <div class="grid grid-3" style="margin-top:24px">
          ${[['admin_users', s.users], ['admin_reports', s.reports], ['admin_open', s.open], ['admin_closed', s.closed], ['admin_delivered', s.delivered], ['admin_hidden', s.hidden]].map(([k, v]) => `
            <div class="card" style="padding:18px"><div class="hint">${t(k)}</div><b style="font-size:26px;font-family:var(--font-en)">${v}</b></div>`).join('')}
        </div>
        <div class="card" style="padding:16px;margin-top:20px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          <div style="flex:1;min-width:220px">
            <b style="font-size:15px">بيانات المحافظات والمدن والقرى</b>
            <p class="hint">${LANG === 'ar' ? 'استيراد 27 محافظة و418 مدينة و5773 قرية/حي في قاعدة البيانات (مصدر مجتمعي مفتوح).' : 'Import 27 governorates, 418 cities and 5773 villages.'}</p>
          </div>
          <button class="btn btn-ghost btn-sm" id="geoImport">استيراد البيانات</button>
          <span class="hint" id="geoMsg"></span>
        </div>
        <h2 class="h3" style="margin:30px 0 14px">${t('admin_recent')}</h2>
        <div class="grid" style="gap:10px">
          ${data.recent.length ? data.recent.map(r => `
            <div class="card" style="padding:14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
              <div style="flex:1;min-width:200px">
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px">
                  <span class="pill ${r.kind === 'lost' ? 'pill-lost' : 'pill-found'}">${r.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
                  <span class="pill pill-neutral">${catName(r.category)}</span>
                  <span class="pill pill-neutral">${r.status}</span>
                  ${r.moderation === 'hidden' ? `<span class="pill pill-lost">${t('admin_hidden_tag')}</span>` : ''}
                </div>
                <a href="#/item/${r.id}" style="font-weight:800">${esc(r.title)}</a>
                <div class="hint">@${esc(r.handle)} · ${esc(areaName(r.area))} · ${timeAgo(r.created_at)} · ${r.photos} 📷 · ${r.questions} Q</div>
              </div>
              <div style="display:flex;gap:8px">
                ${r.moderation === 'hidden'
                  ? `<button class="btn btn-ghost btn-sm" data-mod="restore" data-id="${r.id}">${t('admin_restore')}</button>`
                  : `<button class="btn btn-ghost btn-sm" data-mod="hide" data-id="${r.id}" style="color:var(--rust)">${t('admin_hide')}</button>`}
              </div>
            </div>`).join('') : `<div class="card">${emptyState('docs', t('empty_reports'))}</div>`}
        </div>
      </div>
    </section>`;
  },
  after(){
    const geoBtn = $('#geoImport');
    if (geoBtn) geoBtn.addEventListener('click', async () => {
      const msg = $('#geoMsg');
      geoBtn.disabled = true;
      msg.textContent = 'جاري التحميل…';
      try {
        const data = await fetch('./geo.json').then(r => r.json());
        let done = {govs: 0, cities: 0, areas: 0};
        const r1 = await API.post('/admin/geo-import', {govs: data.govs});
        done.govs = r1.govs;
        for (let i = 0; i < data.cities.length; i += 400) {
          const r = await API.post('/admin/geo-import', {cities: data.cities.slice(i, i + 400)});
          done.cities += r.cities;
          msg.textContent = `مدن: ${done.cities}`;
        }
        for (let i = 0; i < data.areas.length; i += 400) {
          const r = await API.post('/admin/geo-import', {areas: data.areas.slice(i, i + 400)});
          done.areas += r.areas;
          msg.textContent = `قرى: ${done.areas}`;
        }
        msg.textContent = `خلص: ${done.govs} محافظة، ${done.cities} مدينة، ${done.areas} قرية`;
        toast('بيانات المحافظات اتستوردت');
      } catch (e) {
        msg.textContent = e.message || 'فشل الاستيراد';
      }
      geoBtn.disabled = false;
    });
    $$('[data-mod]').forEach(btn => btn.addEventListener('click', async () => {
      try {
        await API.post('/admin/reports/' + btn.dataset.id, {action: btn.dataset.mod});
        toast(t('saved_ok'));
        render();
      } catch (e) { toast(e.message || t('error_generic')); }
    }));
  }
};
