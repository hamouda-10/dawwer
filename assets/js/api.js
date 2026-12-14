/* ============ DAWWER client — API + session store ============ */
const API = {
  async req(path, {method = 'GET', body, signal} = {}) {
    const res = await fetch('/api' + path, {
      cache: 'no-store',
      method,
      headers: body ? {'content-type': 'application/json'} : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
      signal
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* empty body */ }
    if (!res.ok) {
      const err = new Error((data && data.error) || ('HTTP ' + res.status));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  },
  get(path, opts) { return API.req(path, {...opts}); },
  post(path, body, opts) { return API.req(path, {...opts, method: 'POST', body: body || {}}); },
  patch(path, body) { return API.req(path, {method: 'PATCH', body: body || {}}); },
  del(path) { return API.req(path, {method: 'DELETE'}); }
};

const Store = {
  user: null,
  unread: 0,
  stats: {reports: 0, returned: 0, users: 0, areas: 0},
  notifications: [],
  pollTimer: null
};

async function refreshSession() {
  try {
    const res = await API.get('/auth/me');
    Store.user = res.user;
    Store.unread = res.unread || 0;
  } catch (e) {
    Store.user = null;
  }
  paintSession();
}

function paintSession() {
  const guest = document.querySelectorAll('[data-auth="guest"]');
  const member = document.querySelectorAll('[data-auth="member"]');
  guest.forEach(el => { el.hidden = !!Store.user; });
  member.forEach(el => { el.hidden = !Store.user; });
  const nameEl = document.getElementById('navUserName');
  if (nameEl) nameEl.textContent = Store.user ? Store.user.display_name : '';
  const badge = document.getElementById('msgBadge');
  if (badge) {
    badge.hidden = !Store.unread;
    badge.textContent = Store.unread > 9 ? '9+' : Store.unread;
  }
  const adminLink = document.querySelectorAll('[data-admin]');
  adminLink.forEach(el => { el.hidden = !(Store.user && Store.user.role === 'admin'); });
}

function startPolling() {
  clearInterval(Store.pollTimer);
  if (!Store.user) return;
  Store.pollTimer = setInterval(async () => {
    try {
      const res = await API.get('/auth/me');
      if ((res.unread || 0) > Store.unread) {
        toast(LANG === 'ar' ? 'عندك إشعار جديد' : 'You have a new notification');
      }
      Store.unread = res.unread || 0;
      paintSession();
    } catch (e) { /* offline */ }
  }, 30000);
}

function requireAuth(next) {
  if (Store.user) return true;
  location.hash = '#/login?next=' + encodeURIComponent(next || location.hash || '#/');
  return false;
}
