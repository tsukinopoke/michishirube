/* 第7段階：My100との連携（My100 の docs/DATA.md「データ版 v4」の約束どおりに読み書きする）
   ・みちしるべの目標を My100 の「今年すること」に送る（My100 の目標に michiId を入れて、つながりを残す）
   ・My100 で「できた」になったら、みちしるべの目標にも反映できる（1件ずつ確かめてから）
   ・書く前に My100 のデータを読み、合体してから書く。書く前に「My100連携のバックアップ」へ控えを取る */
import { esc, uid, now, clone, curY, fmtFull } from './util.js';
import { S, M, list, get, update, saveMeta } from './store.js';
import { GOAL_ST } from './model.js';
import { ico, scene } from './ui.js';
import { goalYear, whenLabel } from './plan.js';
import { drv, hasTok } from './drive.js';
import { kvGet, kvSet } from './db.js';

export const M100_FOLDER = '今年やりたい100のこと', M100_FILE = 'data-v4.json', M100_V = 4;
export const M100_ST = { todo: 'まだ', doing: '進行中', ongoing: '継続中', done: 'できた', rest: 'おやすみ', released: '手放した', missed: '今回は届かなかった' };
const BK_FOLDER = 'My100連携のバックアップ', BK_KEEP = 3;
export const plain = t => String(t || '').replace(/\|\|([^|]*)\|[^|]*\|\|/g, '$1');   // My100 の「一部を隠す」書き方から本当の文字に
const TYPE = { routine: 'habit', keep: 'habit', multi: 'long', deadline: 'cert' };

/* 読んだ My100 のデータ（端末に控えておく。同期はしない） */
let C = null;   // { at, from: 'drive'|'file', data }
export async function loadCache() { C = (await kvGet('my100')) || null; }
const live = d => (d.goals || []).filter(g => g && g.id && !((d.deleted || {})[g.id] >= (g.u || 0)));
function setCache(data, from) { C = { at: now(), from, data }; kvSet('my100', C); }
const linkedGoals = () => list('goals').filter(g => g.my100 && g.my100.id);
const m100 = id => C && live(C.data).find(g => g.id === id);

/* ===== ドライブ ===== */
async function m100File() {
  const fid = await drv.findFile(M100_FOLDER, null, true); if (!fid) return null;
  return await drv.findFile(M100_FILE, fid);
}
export async function readDrive() {
  if (!hasTok()) throw new Error('auth');
  const id = await m100File(); if (!id) throw new Error('notfound');
  const d = await (await drv.api('files/' + id + '?alt=media')).json();
  if (!d || d.v !== M100_V || !Array.isArray(d.goals)) throw new Error('version');
  setCache(d, 'drive'); M.m100Err = ''; saveMeta();
  return d;
}
/* My100 のファイルに書く：読む → 控えを取る → 変える → 書く */
async function writeDrive(change) {
  const id = await m100File(); if (!id) throw new Error('notfound');
  const d = await (await drv.api('files/' + id + '?alt=media')).json();
  if (!d || d.v !== M100_V || !Array.isArray(d.goals)) throw new Error('version');
  const root = await drv.ensureFolder(); const bk = await drv.folder(BK_FOLDER, root);
  await drv.upload({ name: `my100-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, parents: [bk] }, new Blob([JSON.stringify({ app: 'my100', v: M100_V, at: new Date().toISOString(), data: d })], { type: 'application/json' }));
  try { const q = `'${bk}' in parents and trashed=false`; const j = await (await drv.api('files?q=' + encodeURIComponent(q) + '&fields=files(id,createdTime)&orderBy=createdTime desc&spaces=drive')).json(); for (const f of (j.files || []).slice(BK_KEEP)) await drv.api('files/' + f.id, { method: 'DELETE' }); } catch (e) { }
  change(d);
  await drv.upload({}, new Blob([JSON.stringify(d)], { type: 'application/json' }), id);
  setCache(d, 'drive');
}
/* ファイルで：My100 のバックアップファイル（app: my100）を読む */
export function readFile(obj) {
  const d = obj && obj.app === 'my100' ? obj.data : obj;
  if (!d || d.v !== M100_V || !Array.isArray(d.goals)) return 'My100（データ版4）のバックアップファイルではありません';
  setCache(d, 'file'); return null;
}

/* ===== 送る ===== */
function toM100(g, y, cats) {
  const t = now(), cy = curY();
  const catId = ((cats || []).find(c => c.name === (get('cats', g.cat) || {}).name) || {}).id || '';
  const m = { id: uid(), title: g.title.replace(/\|\|/g, '｜｜'), cat: catId, type: TYPE[g.type] || 'once', status: 'todo', special: false, secret: false, budget: g.costType === 'once' ? (g.cost || 0) : 0, spent: 0, who: [], date: '', months: [], season: '',
    habit: { freq: 'week', per: 0, goal: 0, dows: [], n: 2 }, cover: '', cert: { exam: '', deadline: '' }, long: { start: y ?? cy, end: g.yearEnd || (y ?? cy), unit: '', target: 0, current: 0, steps: [] },
    years: y == null ? [] : [{ y, st: 'in' }], regYear: cy, hist: [], c: t, u: t, michiId: g.id };
  return m;
}
/* picks: [{ id: みちしるべの目標ID, y: 年 or null }] */
export async function send(picks) {
  let made = [];
  await writeDrive(d => {
    made = [];
    for (const p of picks) {
      const g = get('goals', p.id); if (!g) continue;
      const dup = live(d).find(x => x.michiId === g.id);
      if (dup) { made.push([g.id, dup.id]); continue; }
      const m = toM100(g, p.y, d.cats); d.goals.push(m); made.push([g.id, m.id]);
      if (p.y != null && Array.isArray(d.years) && !d.years.includes(p.y)) { d.years.push(p.y); d.yon = d.yon || {}; d.yon[p.y] = now(); }
    }
  });
  for (const [gid, mid] of made) update('goals', gid, { my100: { id: mid, at: now() } });
  return made.length;
}
export function link(gid, mid) { const g = get('goals', gid); if (!g || !m100(mid)) return false; update('goals', gid, { my100: { id: mid, at: now() } }); return true; }
export async function unlinkGoal(gid) {
  const g = get('goals', gid); if (!g || !g.my100) return;
  const mid = g.my100.id; update('goals', gid, { my100: null });
  if (C && C.from === 'drive' && hasTok()) { try { await writeDrive(d => { const x = d.goals.find(z => z.id === mid); if (x && x.michiId === gid) { delete x.michiId; x.u = now(); } }); } catch (e) { } }
}
/* My100 で「できた」になったのに、こちらはまだのもの */
export function doneInM100() { return linkedGoals().filter(g => { const x = m100(g.my100.id); return x && x.status === 'done' && g.status !== 'done'; }); }
export function applyDone(ids) { let n = 0; for (const id of ids) { const g = get('goals', id); if (g && g.status !== 'done') { update('goals', id, { status: 'done', progress: 100 }); n++; } } return n; }
/* michiId が入っているのに、こちらではつながっていないもの（別の端末で送った場合など）をつなぐ */
export function autoLink() { if (!C) return 0; let n = 0; for (const x of live(C.data)) if (x.michiId) { const g = get('goals', x.michiId); if (g && (!g.my100 || g.my100.id !== x.id)) { update('goals', g.id, { my100: { id: x.id, at: now() } }); n++; } } return n; }

/* ===== 画面（人生設計 → My100） ===== */
export function vMy100() {
  const head = `<p class="note m1note">My100は「今年なにをするか」、みちしるべは「どんな人生にしたいか」を考える場所です。みちしるべの目標をMy100に送ったり、My100で「できた」になったものをこちらに反映したりできます。</p>`;
  const src = !C ? '' : `<p class="muted">${C.from === 'drive' ? 'Googleドライブ' : 'ファイル'}から読んだMy100：${fmtFull(C.at)}　${live(C.data).length}件</p>`;
  const reader = `<div class="btnrow">${M.linked ? `<button type="button" class="btn pri" data-act="m1Read">${ico('cloud')}My100を読む（ドライブ）</button>` : ''}<label class="btn">${ico('upload')}My100のバックアップファイルを読む<input type="file" accept="application/json,.json" data-m1file hidden></label></div>
  ${M.m100Err ? `<p class="note warn">${esc({ notfound: 'ドライブにMy100のデータ（「今年やりたい100のこと」フォルダ）が見つかりませんでした。My100と同じGoogleアカウントか、確かめてください。', version: 'My100のデータの版が、みちしるべが知っている形（データ版4）とちがうので、読み書きしませんでした。', read: 'My100のデータが読めませんでした。Googleの権限の都合のことがあります。そのときは「バックアップファイルを読む」を使ってください。' }[M.m100Err] || '')}</p>` : ''}`;
  if (!C) return `${head}<section class="card set">${reader}</section>${M.linked ? '' : '<p class="hint">Googleドライブにつなぐと、My100への送信もできます（My100と同じGoogleアカウントで）。</p>'}`;
  const canWrite = C.from === 'drive' && M.linked;
  const done = doneInM100();
  const lk = linkedGoals();
  const free = list('goals').filter(g => !(g.my100 && g.my100.id) && !['done', 'dropped'].includes(g.status) && g.state !== 'past');
  const unlinkedM = live(C.data).filter(x => !lk.some(g => g.my100.id === x.id));
  const cy = curY();
  const yOpts = g => { const gy = goalYear(g); const def = gy != null && gy >= cy ? gy : cy; return [cy, cy + 1, cy + 2].concat(gy != null && gy > cy + 2 ? [gy] : []).map(y => `<option value="${y}" ${y === def ? 'selected' : ''}>${y}年</option>`).join('') + '<option value="">いつか</option>'; };
  return `${head}<section class="card set">${src}${reader}</section>
  ${done.length ? `<section class="card set m1done"><h2>${ico('check')}My100で「できた」になったもの（${done.length}件）</h2><p class="note">こちらの目標も「達成」にしますか？ 選んだものだけ変えます。</p>
  <ul class="shlist">${done.map(g => `<li><label class="chk"><input type="checkbox" data-m1done value="${esc(g.id)}" checked><span>${esc(g.title)}</span></label></li>`).join('')}</ul><div class="btnrow"><button type="button" class="btn pri" data-act="m1Done">選んだものを達成にする</button></div></section>` : ''}
  <section class="card set"><h2>${ico('plan')}つながっている目標（${lk.length}件）</h2>
  ${lk.length ? `<ul class="m1list">${lk.map(g => { const x = m100(g.my100.id); return `<li><div><b>${esc(g.title)}</b><small class="muted">みちしるべ：${esc(GOAL_ST[g.status] || '')}</small></div><div>${x ? `<small>My100：${esc(plain(x.title))}</small><span class="badge ${x.status === 'done' ? 'ok' : 'quiet'}">My100：${esc(M100_ST[x.status] || x.status)}</span><small class="muted">${esc(x.years && x.years.length ? x.years.filter(z => z.st === 'in').map(z => z.y + '年').join('・') : 'いつか')}</small>` : '<span class="badge warn">My100で見つかりません（消した？）</span>'}</div><button type="button" class="btn sm ghost" data-act="m1Unlink" data-id="${esc(g.id)}">つなぎを外す</button></li>`; }).join('')}</ul>` : '<p class="muted">まだありません。</p>'}</section>
  <section class="card set"><h2>${ico('upload')}My100に送る</h2>
  ${!canWrite ? `<p class="note">送るにはGoogleドライブで読み込んでください${M.linked ? '' : '（Googleドライブにつなぐと使えます）'}。ドライブを使わないときは、下の一覧をコピーして、My100の「まとめて追加」に貼ることもできます。</p><textarea class="aitext" rows="5" readonly id="m1List">${esc(free.map(g => g.title).join('\n'))}</textarea><div class="btnrow"><button type="button" class="btn sm" data-act="m1Copy">一覧をコピー</button></div>`
    : free.length ? `<p class="note">送る目標と、My100のどの年のリストに入れるかを選びます。送る前に、My100のデータの控えをドライブの「みちしるべ/${BK_FOLDER}」に取ります。</p>
  <ul class="m1send">${free.map(g => `<li><label class="chk"><input type="checkbox" data-m1send value="${esc(g.id)}"><span>${esc(g.title)}<small class="muted">${esc(whenLabel(g))}</small></span></label><select data-m1year="${esc(g.id)}" aria-label="${esc(g.title)}を入れる年">${yOpts(g)}</select></li>`).join('')}</ul>
  <div class="btnrow"><button type="button" class="btn pri" data-act="m1Send">選んだ目標をMy100に送る</button></div>` : '<p class="muted">送れる目標がありません（達成・やめたもの・つながっているものは出しません）。</p>'}</section>
  ${unlinkedM.length && free.length ? `<section class="card set"><h2>${ico('link')}My100にすでにある目標とつなぐ</h2><p class="note">同じことを両方に書いていたら、つないでおくと「できた」を反映できます。</p>
  <div class="csvrow"><label class="fld"><span>みちしるべの目標</span><select id="m1g">${free.map(g => `<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('')}</select></label><label class="fld"><span>My100の目標</span><select id="m1m">${unlinkedM.map(x => `<option value="${esc(x.id)}">${esc(plain(x.title))}（${esc(M100_ST[x.status] || '')}）</option>`).join('')}</select></label><button type="button" class="btn" data-act="m1Link">つなぐ</button></div></section>` : ''}`;
}
