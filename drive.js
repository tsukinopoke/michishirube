/* Googleドライブ：ログイン・同期・バックアップ（My100 v4.15.0 の仕組みを、みちしるべ用に移したもの） */
import { S, M, saveMeta, persist, mergeIn, setSyncHook, replaceAll } from './store.js';
import { phLocal, phSet, kvSet, kvGet } from './db.js';
import { photoIds, readImport, migrate } from './model.js';
import { detect, settle, addConflicts, baseOf } from './conflicts.js';
import { uid, today, IOS, INAPP, clone } from './util.js';

const CFG = window.MICHI_CONFIG || {};
export const CLIENT_ID = CFG.googleClientId || '';
export const APP_URL = CFG.appUrl || (location.protocol === 'https:' && !/claude|localhost|127\.0\.0\.1/.test(location.host) ? location.origin + location.pathname.replace(/index\.html$/, '') : '');
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const FOLDER = 'みちしるべ';
export const DATA_FILE = 'michishirube-data.json';
const GEN_FOLDER = 'バックアップ';
const GEN_EVERY = 7 * 864e5, GEN_KEEP = 5;
const REDIRECT_LOGIN = !!CFG.loginRedirect && !!APP_URL && IOS;

let tok = null, tokExp = 0, tokenClient = null, syncing = false, again = false, timer = null;
export let syncState = 'off';   // off（つないでいない）/ need（ログインし直し）/ busy / ok / err / wait（未同期の変更あり）
const listeners = new Set();
export const onSync = fn => listeners.add(fn);
let ui = { toast: () => { }, ask: async () => true };
export const setUI = o => { ui = o; };
let afterSync = null; export const setAfterSync = fn => { afterSync = fn; };   // 同期のあとに、パートナー共有のファイルを更新する
function setSync(s) { syncState = s; listeners.forEach(f => f(s)); }
export const hasTok = () => !!tok && Date.now() < tokExp;
export const isLinked = () => M.linked;

export function initDrive() {
  setSyncHook(() => { clearTimeout(timer); if (hasTok()) timer = setTimeout(() => sync(), 1500); else setSync(M.linked ? 'need' : 'off'); });
  const r = takeRedirectToken(); if (r) onToken(r);
  else setSync(M.linked ? 'need' : 'off');
  if (!CLIENT_ID) return;
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
  s.onload = () => { try { tokenClient = google.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPE, callback: onToken, error_callback: () => setSync(M.linked ? 'need' : 'off') }); } catch (e) { } };
  document.head.appendChild(s);
}
export function connect(pick) {
  if (INAPP) { ui.ask('アプリの中で開いたページでは、Googleのログインがうまく動きません。メニューから「Safariで開く」（Androidは「Chromeで開く」）を選んでから、もう一度押してください。', 'わかった', true); return; }
  if (!CLIENT_ID) { ui.toast('Googleの設定（config.js）がまだ入っていません'); return; }
  if (REDIRECT_LOGIN) { connectRedirect(pick); return; }
  if (!tokenClient) { ui.toast('Googleの準備中です。少し待ってもう一度押してね'); return; }
  tokenClient.requestAccessToken({ prompt: pick ? 'select_account consent' : M.linked ? '' : 'consent' });
}
function connectRedirect(pick) {
  const st = uid(); try { localStorage.setItem('michi_oauth', st); } catch (e) { }
  const q = { client_id: CLIENT_ID, redirect_uri: APP_URL, response_type: 'token', scope: SCOPE, include_granted_scopes: 'true', state: st };
  if (pick) q.prompt = 'select_account consent'; else if (!M.linked) q.prompt = 'consent';
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(q).toString();
}
function takeRedirectToken() {
  if (!/access_token=|error=/.test(location.hash)) return null;
  const h = new URLSearchParams(location.hash.slice(1)); let st = null;
  try { st = localStorage.getItem('michi_oauth'); localStorage.removeItem('michi_oauth'); } catch (e) { }
  try { history.replaceState(null, '', location.pathname + location.search + '#home'); } catch (e) { }
  if (h.get('error')) { setTimeout(() => ui.toast('Googleのログインをやめました'), 300); return null; }
  if (!st || h.get('state') !== st) return null;
  return { access_token: h.get('access_token'), expires_in: h.get('expires_in') };
}
function onToken(r) {
  if (!r || r.error) { setSync(M.linked ? 'need' : 'off'); return; }
  tok = r.access_token; tokExp = Date.now() + ((+r.expires_in || 3600) - 60) * 1000;
  M.linked = true; saveMeta(); sync(true);
}
export function unlink() {
  try { if (tok && window.google) google.accounts.oauth2.revoke(tok, () => { }); } catch (e) { }
  tok = null; Object.assign(M, { linked: false, folderId: null, photoFolderId: null, dataId: null, genFolderId: null, genAt: 0, lastSync: 0, trash: [] }); saveMeta(); setSync('off');
}

async function api(path, opt = {}) {
  if (!hasTok()) throw new Error('auth');
  const r = await fetch((path.startsWith('http') ? '' : 'https://www.googleapis.com/drive/v3/') + path, { ...opt, headers: { Authorization: 'Bearer ' + tok, ...(opt.headers || {}) } });
  if (r.status === 401) { tok = null; throw new Error('auth'); }
  if (r.status === 404) throw new Error('404');
  if (!r.ok) throw new Error('http' + r.status);
  return r;
}
const qs = s => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
async function findFile(name, parent, isFolder) {
  const q = `name=${qs(name)} and trashed=false` + (isFolder ? ` and mimeType='application/vnd.google-apps.folder'` : '') + (parent ? ` and ${qs(parent)} in parents` : '');
  const j = await (await api('files?q=' + encodeURIComponent(q) + '&fields=files(id)&spaces=drive')).json();
  return j.files && j.files[0] ? j.files[0].id : null;
}
async function folder(name, parent) {
  return await findFile(name, parent, true) || (await (await api('files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', ...(parent ? { parents: [parent] } : {}) }) })).json()).id;
}
async function upload(meta, blob, id) {
  const b = 'michi' + uid();
  const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${blob.type}\r\n\r\n`, blob, `\r\n--${b}--`]);
  return (await (await api('https://www.googleapis.com/upload/drive/v3/files' + (id ? '/' + id : '') + '?uploadType=multipart&fields=id', { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).json()).id;
}
export function d2b(u) { const [h, d] = u.split(','); const bin = atob(d); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: (h.match(/:(.*?);/) || [])[1] || 'image/jpeg' }); }
export function b2d(blob) { return new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => r(null); f.readAsDataURL(blob); }); }

/* 写真：端末になければドライブから取ってくる */
export async function phGet(id) {
  let v = await phLocal(id);
  if (!v && S.photoMap[id] && hasTok()) { try { const r = await api('files/' + S.photoMap[id] + '?alt=media'); v = await b2d(new Blob([await r.blob()], { type: 'image/jpeg' })); await phSet(id, v); } catch (e) { } }
  return v;
}

/* 同期：ドライブのデータを読む → 1件ずつ合体 → 書き戻す（上書きしない） */
export async function sync(first) {
  if (!hasTok()) { setSync(M.linked ? 'need' : 'off'); return; }
  if (syncing) { again = true; return; }
  syncing = true; setSync('busy');
  try {
    if (first) await checkAccount();
    if (!M.folderId) M.folderId = await folder(FOLDER);
    if (!M.photoFolderId) M.photoFolderId = await folder('写真', M.folderId);
    saveMeta();
    for (const id of M.trash.splice(0)) { try { await api('files/' + id, { method: 'DELETE' }); } catch (e) { } }
    const left = new Set(M.reupLeft || []);   // アカウントを変えたとき、新しいドライブに入れ直す写真
    for (const p of photoIds(S)) {
      if (S.photoMap[p] && !left.has(p)) continue;
      const u = await phLocal(p); if (!u) continue;
      S.photoMap[p] = await upload({ name: `${today()}_${p}.jpg`, parents: [M.photoFolderId] }, d2b(u));
      if (left.delete(p)) { M.reupLeft = [...left]; saveMeta(); }
    }
    if (M.reupLeft && M.reupLeft.length) { M.reupLeft = [...left].filter(p => photoIds(S).includes(p)); saveMeta(); }
    let found = [];
    if (!M.dataId) M.dataId = await findFile(DATA_FILE, M.folderId);
    if (M.dataId) {
      try { const remote = await (await api('files/' + M.dataId + '?alt=media')).json(); if (remote) { const rm = migrate(remote); if (rm) found = detect(S, rm, await kvGet('syncBase')); mergeIn(remote); } }
      catch (e) { if (e.message === '404') M.dataId = null; else throw e; }
    }
    const cf = settle(found); const nb = baseOf(S);
    M.dataId = await upload(M.dataId ? {} : { name: DATA_FILE, parents: [M.folderId], description: 'みちしるべ のデータ' }, new Blob([JSON.stringify(S)], { type: 'application/json' }), M.dataId);
    await kvSet('syncBase', nb);
    M.lastSync = Date.now(); M.dirty = false; saveMeta();
    await addConflicts(cf);
    await persist({ noSync: true });
    if (cf.length) setTimeout(() => ui.toast(`ほかの端末と食いちがった変更が${cf.length}件ありました。「データ管理・設定」で見比べられます`), 400);
    setSync('ok');
    if (first) ui.toast('Googleドライブと同期しました');
    try { await saveGen(); } catch (e) { }
    if (afterSync) try { await afterSync(); } catch (e) { console.warn('afterSync', e); }
  } catch (e) {
    console.warn('sync', e);
    setSync(e.message === 'auth' ? 'need' : 'err');
  } finally {
    syncing = false;
    if (again) { again = false; setTimeout(() => sync(), 300); }
  }
}

/* つないでいるGoogleアカウントを確かめる。前と違うアカウントなら、新しいドライブに一から入れ直す */
async function checkAccount() {
  let email = '';
  try { const j = await (await api('about?fields=user(emailAddress)')).json(); email = (j.user || {}).emailAddress || ''; } catch (e) { if (e.message === 'auth') throw e; }
  if (!email) return;
  if (M.acct && M.acct !== email) {
    Object.assign(M, { folderId: null, photoFolderId: null, dataId: null, genFolderId: null, genAt: 0, trash: [], reupLeft: photoIds(S) });
    await kvSet('syncBase', null);
  }
  M.acct = email; saveMeta();
}
/* 切りかえの前に、ドライブにしかない写真をこの端末に集める（戻り値：集められなかった枚数） */
export async function pullAllPhotos() {
  let miss = 0;
  for (const p of photoIds(S)) if (!(await phLocal(p)) && !(await phGet(p))) miss++;
  return miss;
}

/* ===== バックアップ ===== */
export async function snapshot() {
  const photos = {};
  for (const p of photoIds(S)) { const v = await phLocal(p); if (v) photos[p] = v; }
  return { app: 'michishirube', v: S.v, at: new Date().toISOString(), data: clone(S), photos };
}
/* ドライブに週1回（最新5つ）。写真はドライブの「写真」フォルダにあるので本体だけ */
async function saveGen(force) {
  if (!force && Date.now() - (M.genAt || 0) < GEN_EVERY) return;
  if (!M.genFolderId) M.genFolderId = await folder(GEN_FOLDER, M.folderId);
  await upload({ name: `backup-${today()}.json`, parents: [M.genFolderId], description: 'みちしるべ のバックアップ（写真は「写真」フォルダ）' }, new Blob([JSON.stringify({ app: 'michishirube', v: S.v, at: new Date().toISOString(), data: S })], { type: 'application/json' }));
  M.genAt = Date.now(); saveMeta();
  const fs = await genFiles(); for (const f of fs.slice(GEN_KEEP)) { try { await api('files/' + f.id, { method: 'DELETE' }); } catch (e) { } }
}
export async function backupNow() { if (!hasTok()) throw new Error('auth'); if (!M.folderId) M.folderId = await folder(FOLDER); await saveGen(true); }
export async function genFiles() {
  if (!hasTok()) return [];
  if (!M.folderId) M.folderId = await findFile(FOLDER, null, true); if (!M.folderId) return [];
  if (!M.genFolderId) M.genFolderId = await findFile(GEN_FOLDER, M.folderId, true); if (!M.genFolderId) return [];
  const q = `${qs(M.genFolderId)} in parents and trashed=false`;
  const j = await (await api('files?q=' + encodeURIComponent(q) + '&orderBy=createdTime desc&fields=files(id,name,createdTime)&spaces=drive')).json();
  return j.files || [];
}
export async function readGen(id) { return await (await api('files/' + id + '?alt=media')).json(); }

/* 戻す・読み込む前に、今の状態をこの端末に取っておく（「戻す前にもどす」） */
export async function savePreRestore() { await kvSet('preRestore', { at: Date.now(), data: clone(S) }); }
export async function getPreRestore() { return kvGet('preRestore'); }
/* 置きかえ（バックアップから戻す）：いまを取っておいてから入れ替える */
export async function restoreFrom(obj) {
  const r = readImport(obj); if (r.error) throw new Error(r.error);
  await savePreRestore();
  for (const [id, v] of Object.entries(r.photos || {})) if (typeof v === 'string' && v.startsWith('data:image/')) await phSet(id, v);
  const keepMap = S.photoMap;
  replaceAll(r.data);
  S.photoMap = { ...keepMap, ...S.photoMap };
  /* 戻した内容を「いちばん新しい」ことにして、同期で古いデータに負けないようにする */
  const t = Date.now();
  for (const k of Object.keys(S)) if (Array.isArray(S[k])) S[k].forEach(x => { if (x && x.id) x.u = t; });
  S.profile.u = t; S.deleted = {};
  await persist();
}
/* 合わせる（ファイルを読み込む）：今のデータは消さず、1件ずつ合体 */
export async function importMerge(obj) {
  const r = readImport(obj); if (r.error) throw new Error(r.error);
  await savePreRestore();
  for (const [id, v] of Object.entries(r.photos || {})) if (typeof v === 'string' && v.startsWith('data:image/')) await phSet(id, v);
  mergeIn(r.data); await persist();
  return r;
}

/* ===== ほかの機能（パートナー共有・My100連携）から使うドライブの道具 ===== */
export const drv = { api, findFile, folder, upload, ensureFolder: async () => { if (!M.folderId) M.folderId = await folder(FOLDER); return M.folderId; } };
