/* この端末への保存（IndexedDB）
   DB名 michishirube / store kv（データ本体・端末の設定）/ store photos（写真：キー＝写真ID、値＝JPEGのdataURL） */
let db = null;
const mem = { kv: {}, photos: {} };   // IndexedDBが使えない環境のための予備（再読み込みで消える）
const pcache = {};

export function openDB() {
  return new Promise(res => {
    try {
      const r = indexedDB.open('michishirube', 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('kv'); d.createObjectStore('photos'); };
      r.onsuccess = () => { db = r.result; res(true); };
      r.onerror = () => res(false); r.onblocked = () => res(false);
    } catch (e) { res(false); }
  });
}
export const hasDB = () => !!db;
function tx(store, mode, fn) {
  return new Promise((res, rej) => {
    try { const t = db.transaction(store, mode); const r = fn(t.objectStore(store)); t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }
    catch (e) { rej(e); }
  });
}
export async function kvGet(k) { if (!db) return mem.kv[k]; return tx('kv', 'readonly', s => s.get(k)); }
export async function kvSet(k, v) { if (!db) { mem.kv[k] = v; return; } return tx('kv', 'readwrite', s => s.put(v, k)); }
export async function phLocal(id) { if (!id) return null; if (pcache[id]) return pcache[id]; const v = db ? await tx('photos', 'readonly', s => s.get(id)) : mem.photos[id]; if (v) pcache[id] = v; return v || null; }
export async function phSet(id, v) { pcache[id] = v; if (db) await tx('photos', 'readwrite', s => s.put(v, id)); else mem.photos[id] = v; }
export async function phDel(id) { delete pcache[id]; if (db) await tx('photos', 'readwrite', s => s.delete(id)); else delete mem.photos[id]; }
export async function phKeys() { if (!db) return Object.keys(mem.photos); return tx('photos', 'readonly', s => s.getAllKeys()); }
export const phCached = id => pcache[id] || null;
