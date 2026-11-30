/* みちしるべ：起動・画面の切りかえ・ボタンの処理
   ボタンは data-act="名前" を書き、下の ACT に同じ名前の処理を足す（My100と同じ決まり） */
import { $, $$, esc, num, clone } from './util.js';
import { S, M, load, persist, saveMeta, onChange, list, get, remove, restore, setProfile, boardToggle, boardMove, add, update, replaceAll } from './store.js';
import { initDrive, onSync, setUI, connect, sync, unlink, hasTok, syncState, snapshot, backupNow, genFiles, readGen, restoreFrom, importMerge, getPreRestore, savePreRestore } from './drive.js';
import { toast, ask, openSheet, closeSheet, sheetOpen, hydrate, ico, MARK } from './ui.js';
import { savePhotos, savePhoto } from './photos.js';
import { sideNav, bottomNav, NAV } from './views/nav.js';
import { vHome } from './views/home.js';
import { vIdeal, openForm, saveForm, reopenAs, LABEL } from './views/ideal.js';
import { vSettings, SYNC_TEXT, SYNC_SHORT, VERSION } from './views/settings.js';
import { vSoon, vMore } from './views/soon.js';
import { vWelcome } from './views/welcome.js';
import { phThumbs, sheetHead } from './views/forms.js';

window.MICHI_VERSION = VERSION;
const route = () => { const h = (location.hash || '#home').slice(1).split('/'); return { page: h[0] || 'home', sub: h[1] || '' }; };
const hasAny = () => ['visions', 'lifestyle', 'spaces', 'wishes', 'clips'].some(k => list(k).length) || S.profile.statement;

function render() {
  const r = route();
  const welcome = !M.onboarded && !hasAny();
  document.body.classList.toggle('is-welcome', welcome);
  const known = NAV.some(n => n.id === r.page) || r.page === 'more';
  const page = known ? r.page : 'home';
  $('#side').innerHTML = sideNav(page);
  $('#bottom').innerHTML = bottomNav(page);
  $('#spBrand').innerHTML = `${MARK}<span><b>みちしるべ</b></span>`;
  let html;
  if (welcome) html = vWelcome();
  else if (page === 'home') html = vHome();
  else if (page === 'ideal') html = vIdeal(r.sub);
  else if (page === 'settings') html = vSettings();
  else if (page === 'more') html = vMore();
  else html = vSoon(page);
  $('#main').innerHTML = html;
  paintSync();
  hydrate($('#main'));
  const t = { home: 'ホーム', ideal: '理想を描く', settings: 'データ管理・設定', more: 'その他' }[page] || (NAV.find(n => n.id === page) || {}).label;
  document.title = (welcome ? 'はじめに' : t) + '｜みちしるべ';
}
function paintSync() {
  const s = M.linked ? (M.dirty && syncState !== 'busy' && syncState !== 'need' ? (syncState === 'err' ? 'err' : 'wait') : syncState) : 'off';
  const html = `<i class="dot s-${s}"></i><span>${SYNC_SHORT[s]}</span>`;
  for (const el of $$('#sideSync,#topSync')) { el.className = el.id === 'sideSync' ? 'side-sync s-' + s : 'top-sync s-' + s; el.innerHTML = html; el.setAttribute('aria-label', '保存の状態：' + SYNC_TEXT[s]); }
}

/* ===== ボタンの処理 ===== */
let pendingHero = false;
const ACT = {
  closeSheet: () => closeSheet(),
  new: b => { const col = b.dataset.col; if (col === 'clips' && route().page !== 'ideal') location.hash = '#ideal/clips'; if (col === 'visions' && route().page !== 'ideal') location.hash = '#ideal/visions'; openForm(col, null, b.dataset.type); },
  edit: (b, e) => { e.preventDefault(); openForm(b.dataset.col, b.dataset.id); },
  del: async b => {
    const col = b.dataset.col, id = b.dataset.id; const r = get(col, id); if (!r) return;
    if (!(await ask(`この${LABEL[col] || '記録'}を消しますか？\n（消したあと、少しのあいだは「元に戻す」で戻せます）`, '消す', false, true))) return;
    const boards = clone(S.boards);
    const gone = remove(col, id); closeSheet();
    toast('消しました', () => { restore(col, gone); if (col === 'clips') { S.boards = boards.map(x => ({ ...x, u: Date.now() })); persist(); } toast('元に戻しました'); });
  },
  boardToggle: b => { const id = b.dataset.id; const on = !(S.boards[0] || { items: [] }).items.includes(id); boardToggle('main', id, on); toast(on ? 'イメージボードに入れました' : 'イメージボードから外しました'); },
  bmove: b => boardMove('main', b.dataset.id, +b.dataset.d),
  phRemove: b => { const f = b.closest('form'); const h = f.querySelector('input[name=photos]'); const ids = JSON.parse(h.value || '[]').filter(x => x !== b.dataset.id); h.value = JSON.stringify(ids); f.querySelector('[data-phs]').innerHTML = phThumbs(ids); hydrate(f); },
  heroPhoto: () => { pendingHero = true; $('#heroInput').click(); },
  editStatement: () => openSheet(`<form data-form="statement">${sheetHead('理想の人生をひとことで', 'ホームのいちばん目立つところに出ます。いつでも書き直せます（前の言葉は記録に残ります）')}
    <label class="fld"><span>ひとこと</span><textarea name="statement" rows="3" placeholder="例：好きな仕事を続けながら、旅と静かな暮らしを両立する。">${esc(S.profile.statement)}</textarea></label>
    <div class="sh-actions"><span></span><div><button type="button" class="btn ghost" data-act="closeSheet">やめる</button><button type="submit" class="btn pri">保存する</button></div></div></form>`, 'ひとこと'),
  connect: () => connect(false),
  syncNow: () => { if (hasTok()) sync(); else connect(false); },
  switchAcc: async () => { if (!(await ask('別のGoogleアカウントに切りかえますか？\n\nこの端末のデータを、次にログインするアカウントのドライブに保存します。いまのアカウントのドライブにも、データはそのまま残ります。', '切りかえる'))) return; if (hasTok()) { try { await sync(); } catch (e) { } } unlink(); connect(true); },
  unlink: async () => { if (!(await ask('この端末とGoogleドライブのつなぎを解除しますか？\n（ドライブのデータは消えません。この端末のデータも残ります）', '解除'))) return; unlink(); render(); toast('解除しました'); },
  syncChip: () => { location.hash = '#settings'; },
  exportJson: async () => {
    const snap = await snapshot(); const blob = new Blob([JSON.stringify(snap)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `michishirube-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('書き出しました（写真もふくむ）');
  },
  backupNow: async () => { try { await backupNow(); toast('ドライブにバックアップしました'); } catch (e) { toast('バックアップできませんでした。ログインし直してください'); } },
  listGens: async () => {
    const box = $('#gens'); box.innerHTML = '<p class="muted">読み込み中…</p>';
    try { const fs = await genFiles(); box.innerHTML = fs.length ? `<ul class="genlist">${fs.map(f => `<li><span>${esc(f.name)}</span><button type="button" class="btn sm" data-act="genRestore" data-id="${esc(f.id)}">この時点に戻す</button></li>`).join('')}</ul>` : '<p class="muted">まだバックアップがありません。</p>'; }
    catch (e) { box.innerHTML = '<p class="muted">読み込めませんでした。ログインし直してください。</p>'; }
  },
  genRestore: async b => {
    if (!(await ask('このバックアップの時点に戻しますか？\n\nいまの状態はこの端末に取っておくので、「戻す前にもどす」で取り消せます。', '戻す'))) return;
    try { await restoreFrom(await readGen(b.dataset.id)); render(); toast('戻しました'); } catch (e) { toast(e.message || '戻せませんでした'); }
  },
  undoRestore: async () => {
    const p = await getPreRestore(); if (!p || !p.data) { toast('取っておいた状態はありません'); return; }
    if (!(await ask(`${new Date(p.at).toLocaleString('ja-JP')} に取っておいた状態に戻しますか？`, '戻す'))) return;
    await restoreFrom({ app: 'michishirube', data: p.data }); render(); toast('戻す前の状態にもどしました');
  },
  catMove: b => {
    const cs = list('cats').sort((x, y) => x.order - y.order); const i = cs.findIndex(c => c.id === b.dataset.id), j = i + +b.dataset.d;
    if (i < 0 || j < 0 || j >= cs.length) return; [cs[i], cs[j]] = [cs[j], cs[i]];
    cs.forEach((c, k) => { if (c.order !== k) update('cats', c.id, { order: k }); });
  },
  catHide: b => { const c = get('cats', b.dataset.id); if (c) update('cats', c.id, { hidden: !c.hidden }); },
  start: () => { const y = +($('#wBirth') || {}).value || null; if (y) setProfile({ birthYear: y }); M.onboarded = true; saveMeta(); location.hash = '#home'; render(); }
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const f = ACT[b.dataset.act]; if (!f) return;
  if (b.tagName === 'A') e.preventDefault();
  f(b, e);
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  const k = f.dataset.form;
  if (['visions', 'lifestyle', 'spaces', 'wishes', 'clips'].includes(k)) {
    const err = saveForm(f); if (err) { toast(err); return; }
    closeSheet(); toast('保存しました'); return;
  }
  if (k === 'statement') { setProfile({ statement: new FormData(f).get('statement').toString().trim() }); closeSheet(); toast('保存しました'); return; }
  if (k === 'profile') { const fd = new FormData(f); setProfile({ name: fd.get('name').toString().trim(), birthYear: +fd.get('birthYear') || null, birthMonth: +fd.get('birthMonth') || null }); toast('保存しました'); return; }
  if (k === 'catAdd') { const n = new FormData(f).get('name').toString().trim(); if (!n) return; add('cats', { name: n, order: list('cats').length }); toast(`「${n}」を足しました`); return; }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.matches('[data-photo-input]')) {
    const f = t.closest('form'); const h = f.querySelector('input[name=photos]');
    const add = await savePhotos([...t.files]); t.value = '';
    if (!add.length) { toast('写真を読み込めませんでした'); return; }
    const ids = [...JSON.parse(h.value || '[]'), ...add]; h.value = JSON.stringify(ids);
    f.querySelector('[data-phs]').innerHTML = phThumbs(ids); hydrate(f); return;
  }
  if (t.id === 'heroInput' && pendingHero) { pendingHero = false; const file = t.files[0]; t.value = ''; if (!file) return; try { const id = await savePhoto(file); setProfile({ heroPhoto: id }); toast('写真を変えました'); } catch (err) { toast('写真を読み込めませんでした'); } return; }
  if (t.matches('form[data-form=clips] input[name=type]')) { reopenAs(t.form, t.value); return; }
  if (t.matches('[data-catname]')) { const n = t.value.trim(); if (n) update('cats', t.dataset.catname, { name: n }); else t.value = (get('cats', t.dataset.catname) || {}).name || ''; return; }
  if (t.matches('[data-import]')) {
    const file = t.files[0]; t.value = ''; if (!file) return;
    let obj; try { obj = JSON.parse(await file.text()); } catch (err) { toast('JSONファイルとして読めませんでした'); return; }
    const how = await ask('読み込み方を選んでください。\n\n「合わせる」：いまのデータは消さず、ファイルの内容を足します（同じものは新しいほうを残す）。\n\n「置きかえ」を使いたいときは、合わせたあとで不要なものを消すか、ドライブのバックアップから戻してください。', '合わせる');
    if (!how) return;
    try { const r = await importMerge(obj); render(); toast(r.warn || '読み込みました。いまの状態は「戻す前にもどす」で取り消せます'); } catch (err) { toast(err.message || '読み込めませんでした'); }
  }
});
document.addEventListener('keydown', async e => { if (e.key === 'Escape' && sheetOpen()) closeSheet(); });

/* ===== はじまり ===== */
(async function boot() {
  setUI({ toast, ask });
  await load();
  onChange(() => { if (!sheetOpen()) render(); else paintSync(); });
  onSync(() => { paintSync(); if (!sheetOpen() && (route().page === 'settings' || document.body.classList.contains('is-welcome'))) render(); });
  initDrive();
  window.addEventListener('hashchange', () => { if (sheetOpen()) closeSheet(); render(); window.scrollTo(0, 0); });
  render();
  window.addEventListener('online', () => { if (hasTok()) sync(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && hasTok() && M.dirty) sync(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  window.__michi = { S: () => S, M: () => M };   // テスト用
})();
