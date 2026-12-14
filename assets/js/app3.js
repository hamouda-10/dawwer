/* ============ DAWWER — messages, my reports, profile, handover ============ */

const REPLIES = {
  ar: [
    'تمام، أنا موجود النهارده بعد 6 لو تحب.',
    'خلاص، نتقابل في نفس المكان اللي لقيتها فيه؟',
    'ابعتلي وقت يناسبك وأنا أظبط.',
    'أنا هجيب الغرض معايا، وإحنا نمسح الكود وخلصنا.',
    'شكرًا لتواصلك، شكل الغرض فعلًا بتاعك.'
  ],
  en: [
    'Sure, I am free today after 6 if that works.',
    'Let us meet where I found it, same spot?',
    'Send me a time that suits you and I will be there.',
    'I will bring it along, we scan the code and done.',
    'Thanks for reaching out, it really sounds like yours.'
  ]
};

/* ================= MESSAGES LIST ================= */
views.messages = {
  title: 'الرسائل | دَوَّر',
  render(){
    const threads = [...state.threads].sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || ''));
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap" style="max-width:880px">
        <span class="eyebrow">${LANG === 'ar' ? 'محادثات آمنة' : 'Safe chats'}</span>
        <h1 class="h1" style="font-size:clamp(28px,4vw,44px)">${t('msgs_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('msgs_lead')}</p>
        <div class="grid" style="margin-top:26px;gap:12px">
          ${threads.length ? threads.map(th => {
            const other = state.reports.find(r => r.id === th.otherId);
            const last = (state.lastMsg || {})[th.id] || null;
            return `<a class="row-card" href="#/thread/${th.id}">
              <img src="${other ? photoOf(other) : './assets/img/item-wallet.jpg'}" alt="" />
              <div class="body">
                <span class="title">${esc(th.otherAlias || (other ? other.ownerName : '—'))} · ${esc(other ? catName(other.category) : '')}</span>
                <span class="sub">${last ? esc(last.text) : (LANG === 'ar' ? 'محادثة جديدة' : 'New chat')}</span>
              </div>
              <div style="display:grid;gap:6px;justify-items:end">
                <span class="pill pill-gold">${th.score}%</span>
                ${th.unread ? `<span class="pill pill-lost">${th.unread}</span>` : ''}
              </div>
            </a>`;
          }).join('') : emptyState('chat', t('no_msgs'), `<a class="btn btn-teal btn-sm" href="#/matches">${t('matches_title')}</a>`)}
        </div>
      </div>
    </section>`;
  },
};

/* ================= THREAD ================= */
views.thread = {
  title: 'محادثة | دَوَّر',
  render(){
    const th = state.threads.find(x => x.id === state.route.params[0]);
    if(!th) return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('chat', t('no_msgs'))}</div></section>`;
    const other = state.reports.find(r => r.id === th.otherId);
    const mine = state.reports.find(r => r.id === th.reportId);
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 24px)">
      <div class="wrap" style="max-width:860px">
        <a href="#/messages" class="btn btn-ghost btn-sm" style="margin-bottom:14px">${icon('arrow')} ${t('msgs_title')}</a>
        <div class="thread">
          <div class="thread-head">
            <span class="avatar">${(th.otherAlias || 'D').slice(0, 1)}</span>
            <div style="flex:1">
              <b style="font-size:15px">${esc(th.otherAlias || (other ? other.ownerName : ''))}</b>
              <div class="hint">${esc(other ? (LANG === 'ar' ? other.title : (other.titleEn || other.title)) : '')}</div>
            </div>
            <span class="pill pill-gold">${th.score}% ${t('score')}</span>
            <span class="pill pill-neutral" title="${t('demo_chat')}">${t('demo_chat')}</span>
          </div>
          <div class="msgs" id="msgs"></div>
          <div class="quick">
            <button type="button" data-q="${LANG === 'ar' ? 'أنا صاحب الغرض، ممكن نتقابل إمتى؟' : 'I am the owner, when can we meet?'}">${LANG === 'ar' ? 'أنا صاحب الغرض' : 'I am the owner'}</button>
            <button type="button" data-q="${LANG === 'ar' ? 'ممكن نتقابل في مكان عام؟' : 'Can we meet in a public place?'}">${LANG === 'ar' ? 'مكان عام' : 'Public place'}</button>
            <button type="button" data-q="${LANG === 'ar' ? 'شكرًا جدًا، جزاك الله خير.' : 'Thank you so much.'}">${LANG === 'ar' ? 'شكرًا' : 'Thanks'}</button>
          </div>
          <div class="composer">
            <input id="msgInput" placeholder="${t('msg_ph')}" maxlength="500" />
            <button class="btn btn-primary" id="sendBtn">${icon('arrowLeft')} ${t('send')}</button>
          </div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
          <a class="btn btn-teal" href="#/handover/${th.id}">${icon('qr')} ${t('qr_handover')}</a>
          <a class="btn btn-ghost" href="#/item/${mine ? mine.id : ''}">${t('for_report')} ${esc(mine ? mine.title : '')}</a>
        </div>
        <p class="hint" style="margin-top:12px">${t('demo_banner')}</p>
      </div>
    </section>`;
  },
  after(){
    const th = state.threads.find(x => x.id === state.route.params[0]);
    if(!th) return;
    const box = $('#msgs');
    const paint = async () => {
      const msgs = await DB.msgsByThread(th.id);
      box.innerHTML = msgs.map(m => {
        const cls = m.from === 'sys' ? 'sys' : (m.from === 'me' ? 'me' : 'them');
        const time = new Date(m.at).toLocaleTimeString(LANG === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {hour: '2-digit', minute: '2-digit'});
        return `<div class="msg ${cls}">${esc(m.text)}${cls === 'sys' ? '' : `<span class="t">${time}</span>`}</div>`;
      }).join('');
      box.scrollTop = box.scrollHeight;
    };
    paint();

    if(th.unread){
      th.unread = 0;
      DB.put('threads', th).then(() => { state.threads = state.threads.map(x => x.id === th.id ? th : x); updateBadges(); });
    }

    const send = async (text) => {
      const value = (text || '').trim();
      if(!value) return;
      await DB.put('messages', {id: uid('m'), threadId: th.id, from: 'me', text: value, at: nowISO()});
      th.lastMessageAt = nowISO();
      await DB.put('threads', th);
      await paint();
      $('#msgInput').value = '';
      clearTimeout(state.replyTimer);
      state.replyTimer = setTimeout(async () => {
        const pool = REPLIES[LANG] || REPLIES.ar;
        const reply = pool[Math.floor(Math.random() * pool.length)];
        await DB.put('messages', {id: uid('m'), threadId: th.id, from: 'them', text: reply, at: nowISO()});
        th.lastMessageAt = nowISO();
        th.unread = (th.unread || 0) + 1;
        await DB.put('threads', th);
        state.threads = state.threads.map(x => x.id === th.id ? th : x);
        if(location.hash.includes(th.id)) await paint();
        updateBadges();
        toast(LANG === 'ar' ? 'رسالة جديدة' : 'New message');
      }, 1600);
    };

    $('#sendBtn').addEventListener('click', () => send($('#msgInput').value));
    $('#msgInput').addEventListener('keydown', e => { if(e.key === 'Enter') send($('#msgInput').value); });
    $$('.quick button').forEach(b => b.addEventListener('click', () => send(b.dataset.q)));
  }
};

/* ================= MY REPORTS ================= */
views.my = {
  title: 'بلاغاتي | دَوَّر',
  render(){
    const mine = myReports();
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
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
          ${mine.length ? mine.map(r => {
            const matches = Match.find(r, state.reports, {limit: 99});
            const th = state.threads.find(x => x.reportId === r.id || x.otherId === r.id);
            return `<div class="card" style="padding:14px;display:grid;gap:12px">
              <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">
                <img src="${photoOf(r)}" alt="" style="width:76px;height:76px;border-radius:12px;object-fit:cover" />
                <div style="flex:1;min-width:180px">
                  <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:4px">
                    <span class="pill ${r.kind === 'lost' ? 'pill-lost' : 'pill-found'}">${r.kind === 'lost' ? t('filter_lost') : t('filter_found')}</span>
                    ${statusPill(r)}
                    <span class="pill pill-neutral">${r.code || ''}</span>
                  </div>
                  <b style="font-size:15.5px">${esc(r.title)}</b>
                  <div class="hint">${esc(areaName(r.area))} · ${fmtDate(r.date)} · ${matches.length} ${LANG === 'ar' ? 'مطابقة' : 'matches'}</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <a class="btn btn-ghost btn-sm" href="#/item/${r.id}">${t('view')}</a>
                  ${th ? `<a class="btn btn-teal btn-sm" href="#/thread/${th.id}">${icon('chat')} ${t('nav_messages')}</a>` : ''}
                  ${th ? `<a class="btn btn-ghost btn-sm" href="#/handover/${th.id}">${icon('qr')} ${t('qr_handover')}</a>` : ''}
                  <button class="btn btn-ghost btn-sm" data-close="${r.id}">${t('close_report')}</button>
                  <button class="btn btn-ghost btn-sm" data-del="${r.id}" aria-label="${t('delete_report')}">${icon('trash')}</button>
                </div>
              </div>
            </div>`;
          }).join('') : emptyState('docs', LANG === 'ar' ? 'لسه مسجلتش أي بلاغ.' : 'You have not filed a report yet.', `<a class="btn btn-teal btn-sm" href="#/report">${t('cta_btn')}</a>`)}
        </div>
      </div>
    </section>`;
  },
  after(){
    $$('[data-close]').forEach(btn => btn.addEventListener('click', async () => {
      const r = state.reports.find(x => x.id === btn.dataset.close);
      if(!r) return;
      r.status = 'closed';
      await DB.put('reports', r);
      toast(LANG === 'ar' ? 'اتقفل البلاغ' : 'Report closed');
      await refresh();
    }));
    $$('[data-del]').forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.dataset.del;
      await DB.del('reports', id);
      const ths = state.threads.filter(x => x.reportId === id || x.otherId === id);
      for(const th of ths){
        const msgs = await DB.msgsByThread(th.id);
        for(const m of msgs) await DB.del('messages', m.id);
        await DB.del('threads', th.id);
      }
      toast(LANG === 'ar' ? 'اتحذف البلاغ' : 'Report deleted');
      await refresh();
    }));
  }
};

/* ================= PROFILE ================= */
views.profile = {
  title: 'حسابي | دَوَّر',
  render(){
    const p = state.profile;
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 34px)">
      <div class="wrap" style="max-width:720px">
        <span class="eyebrow">${LANG === 'ar' ? 'حسابك' : 'Your account'}</span>
        <h1 class="h1" style="font-size:clamp(28px,4vw,44px)">${t('profile_title')}</h1>
        <div class="form-card" style="margin-top:24px;display:grid;gap:16px">
          <div>
            <label class="fl" for="pName">${t('p_name')}</label>
            <input class="input" id="pName" value="${esc(p.name || '')}" placeholder="${LANG === 'ar' ? 'اسمك' : 'Your name'}" maxlength="60" />
          </div>
          <div>
            <label class="fl" for="pAlias">${t('p_alias')}</label>
            <input class="input" id="pAlias" value="${esc(p.alias || '')}" placeholder="${LANG === 'ar' ? 'مثال: صاحب المحفظة' : 'e.g. Wallet owner'}" maxlength="40" />
            <p class="hint">${LANG === 'ar' ? 'ده اللي بيظهر للناس في المحادثات بدل رقمك.' : 'This is what people see in chats instead of your number.'}</p>
          </div>
          <div>
            <label class="fl" for="pArea">${t('p_area')}</label>
            <select class="select" id="pArea">${AREAS.map(a => `<option value="${a.id}" ${p.area === a.id ? 'selected' : ''}>${a[LANG]}</option>`).join('')}</select>
          </div>
          <div>
            <label class="fl">${t('p_notify')}</label>
            <button class="btn btn-ghost btn-sm" id="notifyBtn">${icon('bell')} ${p.notify ? t('notify_on') : t('notify_off')}</button>
          </div>
          <button class="btn btn-primary" id="saveProfile">${icon('check')} ${t('p_saved')}</button>
          <hr style="border:0;border-top:1px solid var(--line);margin:6px 0" />
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-ghost btn-sm" id="exportBtn">${icon('upload')} ${t('p_export')}</button>
            <label class="btn btn-ghost btn-sm" for="importFile" style="cursor:pointer">${icon('download')} ${t('p_import')}</label>
            <input id="importFile" type="file" accept="application/json" style="display:none" />
            <button class="btn btn-ghost btn-sm" id="resetBtn" style="color:var(--rust)">${icon('trash')} ${t('p_reset')}</button>
          </div>
          <p class="hint">${t('demo_banner')}</p>
        </div>
      </div>
    </section>`;
  },
  after(){
    $('#saveProfile').addEventListener('click', async () => {
      state.profile.name = $('#pName').value.trim();
      state.profile.alias = $('#pAlias').value.trim() || (LANG === 'ar' ? 'مستخدم دَوَّر' : 'Dawwer user');
      state.profile.area = $('#pArea').value;
      await DB.kvSet('profile', state.profile);
      toast(t('saved_ok'));
    });
    $('#notifyBtn').addEventListener('click', async () => {
      if(!('Notification' in window)){ toast(LANG === 'ar' ? 'المتصفح مش بيدعم الإشعارات' : 'Notifications are unsupported'); return; }
      if(Notification.permission !== 'granted'){
        const res = await Notification.requestPermission();
        state.profile.notify = res === 'granted';
      } else {
        state.profile.notify = !state.profile.notify;
      }
      await DB.kvSet('profile', state.profile);
      $('#notifyBtn').innerHTML = `${icon('bell')} ${state.profile.notify ? t('notify_on') : t('notify_off')}`;
      if(state.profile.notify) new Notification('دَوَّر', {body: LANG === 'ar' ? 'الإشعارات اتفعلت' : 'Notifications enabled'});
    });
    $('#exportBtn').addEventListener('click', async () => {
      const data = {reports: await DB.all('reports'), threads: await DB.all('threads'), profile: state.profile, exportedAt: nowISO()};
      const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'dawwer-backup.json';
      a.click();
      URL.revokeObjectURL(a.href);
      toast(t('export_ok'));
    });
    $('#importFile').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if(!file) return;
      try {
        const data = JSON.parse(await file.text());
        for(const r of data.reports || []) await DB.put('reports', r);
        for(const th of data.threads || []) await DB.put('threads', th);
        if(data.profile){ state.profile = data.profile; await DB.kvSet('profile', state.profile); }
        await refresh();
        toast(LANG === 'ar' ? 'تم استيراد النسخة' : 'Backup imported');
      } catch(err){ toast(LANG === 'ar' ? 'الملف مش صالح' : 'Invalid file'); }
    });
    $('#resetBtn').addEventListener('click', async () => {
      if(!confirm(LANG === 'ar' ? 'هتمسح كل البلاغات والمحادثات من جهازك. متأكد؟' : 'This erases every report and chat on your device. Sure?')) return;
      for(const store of ['reports', 'threads', 'messages']) await DB.clear(store);
      await DB.kvSet('seeded', false);
      await SEED.seedIfEmpty();
      await refresh();
      toast(t('reset_ok'));
    });
  }
};

/* ================= HANDOVER (QR) ================= */
views.handover = {
  title: 'تأكيد التسليم | دَوَّر',
  render(){
    const th = state.threads.find(x => x.id === state.route.params[0]);
    if(!th) return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('qr', t('no_msgs'))}</div></section>`;
    const other = state.reports.find(r => r.id === th.otherId);
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 30px)">
      <div class="wrap" style="max-width:640px">
        <a href="#/thread/${th.id}" class="btn btn-ghost btn-sm" style="margin-bottom:14px">${icon('arrow')} ${t('msgs_title')}</a>
        <span class="eyebrow">${LANG === 'ar' ? 'التسليم' : 'Handover'}</span>
        <h1 class="h1" style="font-size:clamp(26px,3.6vw,40px)">${t('handover_title')}</h1>
        <p class="lead" style="margin-top:10px">${t('handover_lead')}</p>
        <div class="qr-card" style="margin-top:22px">
          <div id="qrHost"></div>
          <div class="hint">${t('handover_code')}</div>
          <div class="qr-code">${th.handoverCode}</div>
          <div class="hint">${esc(other ? (LANG === 'ar' ? other.title : (other.titleEn || other.title)) : '')}</div>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:18px">
          <a class="btn btn-primary" href="#/scan/${th.id}">${icon('camera')} ${t('handover_scan')}</a>
          <button class="btn btn-teal" id="confirmBtn">${icon('check')} ${t('handover_confirm')}</button>
        </div>
        <p class="hint" style="margin-top:12px">${t('camera_note')}</p>
      </div>
    </section>`;
  },
  after(){
    const th = state.threads.find(x => x.id === state.route.params[0]);
    if(!th) return;
    const payload = `DAWWER|${th.id}|${th.handoverCode}`;
    try {
      const qr = qrcode(0, 'M');
      qr.addData(payload);
      qr.make();
      $('#qrHost').innerHTML = qr.createSvgTag({cellSize: 6, margin: 2, scalable: true});
    } catch(e){
      $('#qrHost').innerHTML = `<p class="hint">QR unavailable</p>`;
    }
    $('#confirmBtn').addEventListener('click', async () => {
      await completeHandover(th, true);
    });
  }
};

async function completeHandover(th, byMe){
  const mine = state.reports.find(r => r.id === th.reportId);
  const other = state.reports.find(r => r.id === th.otherId);
  th.status = 'delivered';
  await DB.put('threads', th);
  for(const r of [mine, other]){
    if(!r) continue;
    r.status = 'closed';
    await DB.put('reports', r);
  }
  await DB.put('messages', {id: uid('m'), threadId: th.id, from: 'sys',
    text: LANG === 'ar' ? 'تم تأكيد التسليم بكود QR، والبلاغ اتقفل.' : 'Handover confirmed by QR. The report is closed.',
    at: nowISO()});
  await loadAll();
  toast(t('handover_done'));
  location.hash = `#/thread/${th.id}`;
}

/* ================= SCAN ================= */
views.scan = {
  title: 'مسح كود التسليم | دَوَّر',
  render(){
    const th = state.threads.find(x => x.id === state.route.params[0]);
    if(!th) return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)"><div class="wrap">${emptyState('qr', t('no_msgs'))}</div></section>`;
    return `
    <section class="section" style="padding-top:calc(var(--nav-h) + 30px)">
      <div class="wrap" style="max-width:560px">
        <a href="#/handover/${th.id}" class="btn btn-ghost btn-sm" style="margin-bottom:14px">${icon('arrow')} ${t('back_to')}</a>
        <h1 class="h1" style="font-size:clamp(24px,3.4vw,36px)">${t('handover_scan')}</h1>
        <div class="scan-box" style="margin-top:20px">
          <video id="scanVideo" playsinline muted></video>
          <div class="scan-frame"></div>
        </div>
        <p class="hint" id="scanMsg" style="margin-top:12px">${t('camera_note')}</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
          <label class="btn btn-ghost btn-sm" for="qrFile" style="cursor:pointer">${icon('upload')} ${t('upload_qr')}</label>
          <input id="qrFile" type="file" accept="image/*" style="display:none" />
        </div>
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
    const th = state.threads.find(x => x.id === state.route.params[0]);
    if(!th) return;
    const video = $('#scanVideo');
    const msg = $('#scanMsg');
    let stream = null, raf = null, stopFlag = false;

    const tryPayload = async (raw) => {
      if(!raw) return false;
      const parts = String(raw).split('|');
      if(parts[0] !== 'DAWWER' || parts.length < 3) return false;
      const code = parts[2].trim().toUpperCase();
      if(code === (th.handoverCode || '').toUpperCase()){
        stop();
        await completeHandover(th, false);
        return true;
      }
      msg.textContent = LANG === 'ar' ? 'الكود مش بتاع المحادثة دي.' : 'That code belongs to another chat.';
      return false;
    };

    const stop = () => {
      stopFlag = true;
      if(raf) cancelAnimationFrame(raf);
      if(stream) stream.getTracks().forEach(t => t.stop());
    };
    state.scanning = {stop};

    const scanLoop = () => {
      if(stopFlag) return;
      if(video.readyState === video.HAVE_ENOUGH_DATA){
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = window.jsQR ? jsQR(img.data, img.width, img.height, {inversionAttempts: 'dontInvert'}) : null;
        if(found && found.data){
          tryPayload(found.data).then(hit => { if(!hit) raf = requestAnimationFrame(scanLoop); });
          return;
        }
      }
      raf = requestAnimationFrame(scanLoop);
    };

    if(navigator.mediaDevices && navigator.mediaDevices.getUserMedia){
      navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}})
        .then(s => { stream = s; video.srcObject = s; video.play(); scanLoop(); })
        .catch(() => { msg.textContent = t('camera_note'); });
    }

    $('#qrFile').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if(!file) return;
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width; canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const found = window.jsQR ? jsQR(data.data, data.width, data.height) : null;
        if(found && found.data) tryPayload(found.data);
        else msg.textContent = LANG === 'ar' ? 'مقدرناش نقرا كود من الصورة.' : 'No QR code found in that image.';
      };
      img.src = URL.createObjectURL(file);
    });

    $('#manualBtn').addEventListener('click', async () => {
      const val = $('#manualCode').value.trim().toUpperCase();
      if(val === (th.handoverCode || '').toUpperCase()){
        stop();
        await completeHandover(th, true);
      } else {
        $('#manualMsg').innerHTML = `<span style="color:var(--rust);font-weight:700">${LANG === 'ar' ? 'الكود غلط.' : 'Wrong code.'}</span>`;
      }
    });
  }
};

/* ================= 404 ================= */
views.notFound = {
  title: 'دَوَّر',
  render(){
    return `<section class="section" style="padding-top:calc(var(--nav-h) + 60px)">
      <div class="wrap">${emptyState('search', t('item_not_found'), `<a class="btn btn-teal btn-sm" href="#/">${t('go_home')}</a>`)}</div>
    </section>`;
  }
};
