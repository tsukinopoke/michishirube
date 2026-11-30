/* データ本体（S）と端末の設定（M）を持ち、変更・保存を受けもつ */
import { kvGet, kvSet, openDB, hasDB } from './db.js';
import { blank, migrate, MK, applyChange, merge } from './model.js';
import { clone, now } from './util.js';

export let S = blank();
export let M = { linked: false, folderId: null, photoFolderId: null, dataId: null, genFolderId: null, genAt: 0, lastSync: 0, trash: [], onboarded: false, dirty: false };
const subs = new Set();
let syncHook = null;   // drive.js が登録する「保存したら同期してね」の合図

export const onChange = fn => subs.add(fn);
export const setSyncHook = fn => { syncHook = fn; };
const notify = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });

export async function load() {
  await openDB();
  const d = await kvGet('data');
  if (d) S = migrate(d) || blank();
  const m = await kvGet('meta');
  if (m) M = Object.assign(M, m);
  return { db: hasDB(), hadData: !!d };
}
let lastSaveOk = true;
export const saveOk = () => lastSaveOk;
export async function persist(opts = {}) {
  try { await kvSet('data', clone(S)); lastSaveOk = true; } catch (e) { lastSaveOk = false; }
  if (!opts.noSync) { M.dirty = true; saveMeta(); if (syncHook) syncHook(); }
  notify();
}
export function saveMeta() { kvSet('meta', clone(M)).catch(() => { }); }
export function replaceAll(next) { S = migrate(next) || blank(); }
export function mergeIn(remote) { S = merge(S, remote); }

/* ===== 変更の窓口（画面からはこれだけを使う） ===== */
export const list = col => (S[col] || []).filter(r => !(S.deleted[r.id] >= (r.u || 0)));
export const get = (col, id) => (S[col] || []).find(r => r.id === id);
export function add(col, o) { const r = MK[col](o); S[col].push(r); persist(); return r; }
export function update(col, id, changes) { const r = get(col, id); if (!r) return null; if (applyChange(r, changes)) persist(); return r; }
export function remove(col, id) {
  const i = S[col].findIndex(r => r.id === id); if (i < 0) return null;
  const [r] = S[col].splice(i, 1); S.deleted[id] = now();
  if (col === 'clips') for (const b of S.boards) if (b.items.includes(id)) { b.items = b.items.filter(x => x !== id); b.u = now(); }
  persist(); return r;
}
/* 「元に戻す」用：消したものをそのまま戻す */
export function restore(col, r) { delete S.deleted[r.id]; r.u = now(); S[col].push(r); persist(); }
export function setProfile(changes) { if (applyChange(S.profile, changes)) persist(); }
export function boardToggle(boardId, clipId, on) {
  const b = get('boards', boardId) || S.boards[0]; if (!b) return;
  const has = b.items.includes(clipId);
  if (on && !has) b.items.unshift(clipId); else if (!on && has) b.items = b.items.filter(x => x !== clipId); else return;
  b.u = now(); persist();
}
export function boardMove(boardId, clipId, dir) {
  const b = get('boards', boardId); if (!b) return; const i = b.items.indexOf(clipId), j = i + dir;
  if (i < 0 || j < 0 || j >= b.items.length) return;
  [b.items[i], b.items[j]] = [b.items[j], b.items[i]]; b.u = now(); persist();
}
