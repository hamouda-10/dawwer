/* ============ tiny IndexedDB layer ============ */
const DB = (() => {
  const NAME = 'dawwer-db', VER = 1;
  let db = null;

  function open(){
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, VER);
      req.onupgradeneeded = (e) => {
        const d = e.target.result;
        if(!d.objectStoreNames.contains('reports')) d.createObjectStore('reports', {keyPath:'id'});
        if(!d.objectStoreNames.contains('threads')) d.createObjectStore('threads', {keyPath:'id'});
        if(!d.objectStoreNames.contains('messages')){
          const s = d.createObjectStore('messages', {keyPath:'id'});
          s.createIndex('threadId', 'threadId', {unique:false});
        }
        if(!d.objectStoreNames.contains('kv')) d.createObjectStore('kv', {keyPath:'k'});
      };
      req.onsuccess = () => { db = req.result; resolve(db); };
      req.onerror = () => reject(req.error);
    });
  }

  const wrap = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const store = (name, mode='readonly') => db.transaction(name, mode).objectStore(name);

  return {
    open,
    all(name){ return wrap(store(name).getAll()); },
    get(name, key){ return wrap(store(name).get(key)); },
    put(name, val){ return wrap(store(name, 'readwrite').put(val)); },
    del(name, key){ return wrap(store(name, 'readwrite').delete(key)); },
    clear(name){ return wrap(store(name, 'readwrite').clear()); },
    async kvGet(k, fallback){
      const row = await wrap(store('kv').get(k));
      return row ? row.v : fallback;
    },
    kvSet(k, v){ return wrap(store('kv', 'readwrite').put({k, v})); },
    async msgsByThread(threadId){
      const idx = store('messages').index('threadId');
      const rows = await wrap(idx.getAll(threadId));
      return rows.sort((a,b) => a.at.localeCompare(b.at));
    }
  };
})();

const uid = (p='id') => p + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
const nowISO = () => new Date().toISOString();
