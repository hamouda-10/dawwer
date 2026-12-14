/* DAWWER — قائمة اختيار واحدة مخصصة (بحث + كيبورد + bottom sheet على الموبايل) */
(function(){
  let openPicker = null;

  function closeAll(except){
    if (openPicker && openPicker !== except) openPicker.close();
  }

  function Picker(btn, opts){
    this.btn = btn;
    this.opts = opts;
    this.value = btn.dataset.value || '';
    this.rows = [];
    this.filtered = [];
    this.active = -1;
    this.panel = null;
    this.build();
  }

  Picker.prototype.build = function(){
    const self = this;
    this.btn.type = 'button';
    this.btn.classList.add('gp-btn');
    this.btn.innerHTML = `<span class="gp-val"></span><svg class="gp-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
    this.btn.addEventListener('click', e => { e.preventDefault(); self.toggle(); });
    this.btn.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); self.open(); }
    });
    this.paint();
  };

  Picker.prototype.paint = function(){
    const el = this.btn.querySelector('.gp-val');
    if (this.value) { el.textContent = this.value; el.classList.remove('is-empty'); }
    else { el.textContent = this.opts.placeholder || ''; el.classList.add('is-empty'); }
    this.btn.dataset.value = this.value;
  };

  Picker.prototype.setRows = function(rows){
    this.rows = rows || [];
    this.filtered = this.rows.slice();
    if (this.panel) this.renderList();
  };

  Picker.prototype.setDisabled = function(disabled, hint){
    this.btn.disabled = !!disabled;
    this.btn.classList.toggle('is-disabled', !!disabled);
    if (hint) this.btn.setAttribute('title', hint);
    /* مش بنمسح القيمة هنا: التصفير بيحصل صريح في onGov/onCity، والمسح هنا كان بيضيّع القيم الراجعة من السيرفر */
  };

  Picker.prototype.setValue = function(v, silent){
    this.value = v || '';
    this.paint();
    if (!silent && this.opts.onChange) this.opts.onChange(this.value);
  };

  Picker.prototype.toggle = function(){ this.panel ? this.close() : this.open(); };

  Picker.prototype.open = function(){
    if (this.btn.disabled) return;
    closeAll(this);
    const self = this;
    this.panel = document.createElement('div');
    this.panel.className = 'gp-panel';
    this.panel.innerHTML = `
      <div class="gp-sheet-head"><span>${this.opts.title || ''}</span><button type="button" class="gp-x" aria-label="إغلاق">×</button></div>
      <input class="gp-search" type="search" placeholder="${this.opts.search || 'دوّر…'}" autocomplete="off" />
      <div class="gp-body">
        <div class="gp-loading" hidden><span class="gp-spin" aria-hidden="true"></span> بنجيب القايمة…</div>
        <div class="gp-error" hidden></div>
        <ul class="gp-list" role="listbox" tabindex="-1"></ul>
      </div>`;
    document.body.appendChild(this.panel);
    document.body.classList.add('gp-open');
    this.btn.setAttribute('aria-expanded', 'true');

    const search = this.panel.querySelector('.gp-search');
    search.addEventListener('input', () => self.filter(search.value));
    search.addEventListener('keydown', e => self.onKey(e));
    this.panel.querySelector('.gp-x').addEventListener('click', () => self.close());
    this.panel.addEventListener('click', e => { if (e.target === self.panel) self.close(); });
    this.filter('');
    this.position();
    if (!this.rows.length && this.opts.loader) this.reload();
    search.focus({preventScroll:true});
    this._reposition = () => this.position();
    window.addEventListener('scroll', this._reposition, true);
    window.addEventListener('resize', this._reposition);
    openPicker = this;
    this._esc = e => { if (e.key === 'Escape') self.close(); };
    document.addEventListener('keydown', this._esc);
  };

  Picker.prototype.reload = function(){
    const self = this;
    if (!this.panel || !this.opts.loader) return;
    const loading = this.panel.querySelector('.gp-loading');
    const errBox = this.panel.querySelector('.gp-error');
    const list = this.panel.querySelector('.gp-list');
    loading.hidden = false; errBox.hidden = true; list.hidden = true;
    Promise.resolve().then(() => self.opts.loader()).then(rows => {
      if (!self.panel) return;
      loading.hidden = true; list.hidden = false;
      self.setRows(rows || []);
      self.filter(self.panel.querySelector('.gp-search').value || '');
      self.position();
    }).catch(err => {
      if (!self.panel) return;
      loading.hidden = true; list.hidden = true;
      errBox.hidden = false;
      errBox.innerHTML = `<span>مقدرناش نجيب القايمة. جرّب تاني.</span><button type="button" class="gp-retry">جرّب تاني</button>`;
      errBox.querySelector('.gp-retry').addEventListener('click', () => self.reload());
    });
  };

  Picker.prototype.position = function(){
    if (!this.panel) return;
    if (window.innerWidth <= 700) {
      /* mobile: fixed bottom sheet (CSS handles it) */
      this.panel.style.position = 'fixed';
      this.panel.style.top = '';
      this.panel.style.left = '';
      this.panel.style.width = '';
      this.panel.style.maxHeight = '60vh';
      this.panel.style.top = '';
      const l = this.panel.querySelector('.gp-list');
      if (l) l.style.maxHeight = '';
      return;
    }
    const r = this.btn.getBoundingClientRect();
    const panel = this.panel;
    const vh = window.innerHeight;
    const W = Math.max(r.width, 320);
    panel.style.position = 'fixed';
    panel.style.width = W + 'px';
    panel.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 8 - W)) + 'px';
    const below = vh - r.bottom - 12;
    const above = r.top - 12;
    const want = 380;                                   /* search + a full list */
    const room = Math.max(below, above);
    let h = Math.min(want, room);
    h = Math.max(h, Math.min(300, vh - 24));            /* never a one-row stub */
    h = Math.min(h, vh - 24);
    const openUp = below < Math.min(want, 240) && above > below;
    let top = openUp ? (r.top - h - 6) : (r.bottom + 6);
    top = Math.max(8, Math.min(top, vh - h - 8));
    panel.style.maxHeight = h + 'px';
    panel.style.top = top + 'px';
    const list = panel.querySelector('.gp-list');
    if (list) list.style.maxHeight = Math.max(140, h - 78) + 'px';
  };

  Picker.prototype.close = function(){
    if (!this.panel) return;
    if (this._reposition) {
      window.removeEventListener('scroll', this._reposition, true);
      window.removeEventListener('resize', this._reposition);
      this._reposition = null;
    }
    this.panel.remove();
    this.panel = null;
    document.body.classList.remove('gp-open');
    this.btn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', this._esc);
    if (openPicker === this) openPicker = null;
  };

  Picker.prototype.filter = function(q){
    const needle = (q || '').trim();
    this.filtered = needle ? this.rows.filter(r => r.indexOf(needle) !== -1) : this.rows.slice();
    this.active = this.filtered.length ? 0 : -1;
    this.renderList();
  };

  Picker.prototype.renderList = function(){
    const list = this.panel && this.panel.querySelector('.gp-list');
    if (!list) return;
    if (!this.filtered.length) {
      list.innerHTML = `<li class="gp-empty">${this.opts.empty || 'مفيش نتايج'}</li>`;
      return;
    }
    const cap = 200;
    const shown = this.filtered.slice(0, cap);
    list.innerHTML = shown.map((r, i) => `<li role="option" class="gp-item${r === this.value ? ' is-sel' : ''}${i === this.active ? ' is-active' : ''}" data-i="${i}">${r}</li>`).join('')
      + (this.filtered.length > cap ? `<li class="gp-more">لسه فيه ${this.filtered.length - cap} نتيجة — اكتب للتصفية</li>` : '');
    list.querySelectorAll('.gp-item').forEach(li => {
      li.addEventListener('click', () => this.pick(Number(li.dataset.i)));
      li.addEventListener('mousemove', () => { this.active = Number(li.dataset.i); this.mark(); });
    });
    const act = list.querySelector('.is-active');
    if (act && act.scrollIntoView) act.scrollIntoView({block:'nearest'});
  };

  Picker.prototype.mark = function(){
    const list = this.panel && this.panel.querySelector('.gp-list');
    if (!list) return;
    list.querySelectorAll('.gp-item').forEach((li, i) => li.classList.toggle('is-active', i === this.active));
    const act = list.querySelector('.is-active');
    if (act && act.scrollIntoView) act.scrollIntoView({block:'nearest'});
  };

  Picker.prototype.pick = function(i){
    const v = this.filtered[i];
    if (v === undefined) return;
    this.setValue(v);
    this.close();
    this.btn.focus({preventScroll:true});
  };

  Picker.prototype.onKey = function(e){
    if (e.key === 'ArrowDown') { e.preventDefault(); this.active = Math.min(this.active + 1, Math.min(this.filtered.length, 200) - 1); this.mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.active = Math.max(this.active - 1, 0); this.mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); if (this.active >= 0) this.pick(this.active); }
    else if (e.key === 'Escape') { e.preventDefault(); this.close(); this.btn.focus({preventScroll:true}); }
  };

  /* أي تنقّل بين الصفحات يقفل أي لوحة مفتوحة (اللوحة portal على body) */
  window.addEventListener('hashchange', function(){ closeAll(null); });
  window.DAWWER_CLOSE_PICKERS = closeAll;

  /* ---------- public API ---------- */
  const DAWWER = window.DAWWER = window.DAWWER || {};


  DAWWER.simplePicker = function(sel, opts){
    const el = document.querySelector(sel);
    if (!el) return null;
    const p = new Picker(el, {
      title: opts.title,
      placeholder: opts.placeholder,
      search: opts.search,
      empty: opts.empty,
      onChange: opts.onChange,
      loader: opts.loader
    });
    if (opts.rows) p.setRows(opts.rows);
    return p;
  };

  DAWWER.geoPicker = function(opts){
    /* opts: {gov, city, village} selectors (buttons) */
    const govEl = document.querySelector(opts.gov);
    const cityEl = document.querySelector(opts.city);
    const vilEl = document.querySelector(opts.village);
    if (!govEl) return null;
    const g = new Picker(govEl, {title:'المحافظة', placeholder:'اختار المحافظة', onChange: onGov, loader: loadGovs});
    const c = new Picker(cityEl, {title:'المدينة / المركز', placeholder:'اختار المدينة', onChange: onCity, loader: loadCitiesForCurrent});
    const v = new Picker(vilEl, {title:'القرية / الحي', placeholder:'اختار القرية', onChange: null, loader: loadAreasForCurrent});
    let govs = [], cities = [], areas = [];
    /* القيم الجاية من السيرفر لازم تتقري قبل أي تصفير */
    const initial = {gov: (g.value || '').trim(), city: (c.value || '').trim(), village: (v.value || '').trim()};
    c.setDisabled(true, 'اختار المحافظة الأول');
    v.setDisabled(true, 'اختار المدينة الأول');

    async function loadGovs(){
      govs = (await API.get('/geo/govs')).govs;
      g.setRows(govs.map(x => x.name_ar));
      return govs.map(x => x.name_ar);
    }
    async function loadCitiesForCurrent(){
      const hit = govs.find(x => x.name_ar === g.value);
      if (!hit) return [];
      cities = (await API.get('/geo/cities?gov=' + hit.id)).cities;
      const names = cities.map(x => x.name_ar);
      c.setRows(names);
      return names;
    }
    async function loadAreasForCurrent(){
      const hit = govs.find(x => x.name_ar === g.value);
      if (!hit) return [];
      const all = (await API.get('/geo/cities?gov=' + hit.id)).cities;
      const city = all.find(x => x.name_ar === c.value);
      if (!city) return [];
      areas = (await API.get('/geo/areas?city=' + city.id)).areas;
      const names = areas.map(x => x.name_ar);
      v.setRows(names);
      return names;
    }

    async function onGov(name){
      c.setValue(''); v.setValue('');
      c.setRows([]); v.setRows([]);
      c.setDisabled(true, 'اختار المحافظة الأول');
      v.setDisabled(true, 'اختار المدينة الأول');
      const hit = govs.find(x => x.name_ar === name);
      if (!hit) return;
      try {
        cities = (await API.get('/geo/cities?gov=' + hit.id)).cities.map(x => x.name_ar);
        c.setRows(cities);
        c.setDisabled(false);
      } catch (e) {}
      if (opts.onChange) opts.onChange();
    }
    async function onCity(name){
      v.setValue(''); v.setRows([]);
      v.setDisabled(true, 'اختار المدينة الأول');
      const hit = govs.find(x => x.name_ar === g.value);
      if (!hit) return;
      try {
        const all = (await API.get('/geo/cities?gov=' + hit.id)).cities;
        const city = all.find(x => x.name_ar === name);
        if (!city) return;
        areas = (await API.get('/geo/areas?city=' + city.id)).areas.map(x => x.name_ar);
        v.setRows(areas);
        v.setDisabled(false);
      } catch (e) {}
      if (opts.onChange) opts.onChange();
    }
    /* تحميل المدن/القرى من غير ما نمسح القيمة المختارة (عشان الاسترجاع من السيرفر) */
    async function fillCities(govName){
      const hit = govs.find(x => x.name_ar === govName);
      if (!hit) return [];
      cities = (await API.get('/geo/cities?gov=' + hit.id)).cities;
      const names = cities.map(x => x.name_ar);
      c.setRows(names);
      c.setDisabled(false);
      return names;
    }
    async function fillAreas(govName, cityName){
      const hit = govs.find(x => x.name_ar === govName);
      if (!hit) return [];
      const all = (await API.get('/geo/cities?gov=' + hit.id)).cities;
      const city = all.find(x => x.name_ar === cityName);
      if (!city) return [];
      areas = (await API.get('/geo/areas?city=' + city.id)).areas;
      const names = areas.map(x => x.name_ar);
      v.setRows(names);
      v.setDisabled(false);
      return names;
    }

    (async () => {
      const gv = initial.gov, cv = initial.city, vv = initial.village;
      try {
        await loadGovs();
        if (!gv || !govs.some(x => x.name_ar === gv)) return;
        await fillCities(gv);
        if (!cv) return;
        c.setValue(cv, true);
        await fillAreas(gv, cv);
        if (vv) v.setValue(vv, true);
      } catch (e) {}
    })();
    return {gov:g, city:c, village:v};
  };
})();
