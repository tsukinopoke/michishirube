/* みちしるべ：起動・画面の切りかえ・ボタンの処理
   ボタンは data-act="名前" を書き、下の ACT に同じ名前の処理を足す（My100と同じ決まり） */
import { $, $$, esc, num, clone } from './util.js';
import { S, M, load, persist, saveMeta, onChange, list, get, remove, restore, setProfile, boardToggle, boardMove, add, update, replaceAll } from './store.js';
import { initDrive, onSync, setUI, connect, sync, unlink, hasTok, syncState, snapshot, backupNow, genFiles, readGen, restoreFrom, importMerge, getPreRestore, savePreRestore } from './drive.js';
import { toast, ask, openSheet, closeSheet, sheetOpen, hydrate, ico, MARK } from './ui.js';
import { savePhotos, savePhoto } from './photos.js';
import { sideNav, bottomNav, NAV, GROUPS, groupOf } from './nav.js';
import { vHome } from './home.js';
import { vIdeal, openForm, saveForm, reopenAs, LABEL } from './ideal.js';
import { vSettings, SYNC_TEXT, SYNC_SHORT, VERSION } from './settings.js';
import { vSoon, vMore } from './soon.js';
import { vWelcome } from './welcome.js';
import { phThumbs, sheetHead } from './forms.js';
import { vPlan, openGoal, saveGoal, reopenGoal } from './plan.js';
import { vAnalysis, openCurrent, saveCurrent } from './analysis.js';
import { VISION_ASPECTS } from './model.js';
import { relAdd, relDel, relList, impactsOf, openImpacts, applyImpacts } from './relations.js';
import { vMoney, openCost, saveCost, calcText } from './money.js';
import { openSkill, saveSkill } from './skills.js';
import { dismiss } from './check.js';
import { setGap } from './analysis.js';
import { openMuse, saveMuse } from './muses.js';
import { openScenario, saveScenario, scOpt } from './scenarios.js';
import { vLog, openLog, saveLog } from './log.js';
import { CONFLICTS, loadConflicts, useOther, keepNow } from './conflicts.js';
import { vPrint, buildZip, csvOf, readExportZip, download } from './export.js';
import { pullAllPhotos } from './drive.js';
import { vPartner, openTalk, saveTalk, talkToGoal, sharePayload, readShare, invite, stopSharing, setPartnerLink, shareSync } from './partner.js';
import * as m1 from './my100.js';
import { setAfterSync } from './drive.js';
import { vAi, makePrompt, setThemeScopes, readAnswer, clearPending, applyPicked } from './ai.js';

window.MICHI_VERSION = VERSION;
const route = () => { const h = (location.hash || '#home').slice(1).split('/'); return { page: h[0] || 'home', sub: h[1] || '', third: decodeURIComponent(h[2] || '') }; };
const hasAny = () => ['visions', 'lifestyle', 'spaces', 'wishes', 'clips', 'goals', 'current', 'muses', 'scenarios', 'lifelog'].some(k => list(k).length) || S.profile.statement;

/* 「計画」「ふりかえり」の画面では、まとめたタブに入れかえる */
function groupTabs(html, grp, active) {
  const nav = `<nav class="tabs" aria-label="${grp === 'plan' ? '計画' : 'ふりかえり'}の中の切り替え">${GROUPS[grp].map(([h, n]) => `<a href="${h}" class="tab ${h === active ? 'on' : ''}" ${h === active ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  html = html.replace(/<div class="kick">[^<]*<\/div>/, `<div class="kick">${grp === 'plan' ? 'Plan' : 'Review'}</div>`).replace(/<h1>[^<]*<\/h1>/, `<h1>${grp === 'plan' ? '計画' : 'ふりかえり'}</h1>`);
  const i = html.indexOf('<nav class="tabs"');
  if (i >= 0) { const j = html.indexOf('</nav>', i) + 6; return html.slice(0, i) + nav + html.slice(j); }
  const k = html.indexOf('</header>');
  return k >= 0 ? html.slice(0, k + 9) + nav + html.slice(k + 9) : nav + html;
}
function render() {
  document.documentElement.dataset.theme = 'dream';   // 0.13.1 から色は「ゆめ」だけ（ロゴの色に合わせるため）
  const r = route();
  const welcome = !M.onboarded && !hasAny();
  document.body.classList.toggle('is-welcome', welcome);
  const known = NAV.some(n => n.id === r.page) || r.page === 'more' || r.page === 'print';
  const page = known ? r.page : 'home';
  $('#side').innerHTML = sideNav(page === 'print' ? 'settings' : page);
  $('#bottom').innerHTML = bottomNav(page === 'print' ? 'settings' : page);
  $('#spBrand').innerHTML = `${MARK}<span><b>みちしるべ</b></span>`;
  let html;
  if (welcome) html = vWelcome();
  else if (page === 'home') html = vHome();
  else if (page === 'ideal') html = vIdeal(r.sub);
  else if (page === 'plan') html = vPlan(r.sub, r.third);
  else if (page === 'analysis') html = vAnalysis(r.sub, r.third);
  else if (page === 'money') html = vMoney();
  else if (page === 'log') html = vLog(r.sub, r.third);
  else if (page === 'settings') html = vSettings();
  else if (page === 'print') html = vPrint();
  else if (page === 'ai') html = vAi(r.sub);
  else if (page === 'partner') html = vPartner(r.sub);
  else if (page === 'more') html = vMore();
  else html = vSoon(page);
  const grp = !welcome && groupOf(page);
  if (grp) html = groupTabs(html, grp, page === 'money' ? '#money' : `#${page}/${r.sub || { plan: 'timeline', log: 'entries', analysis: 'now' }[page]}`);
  $('#main').innerHTML = html;
  paintSync();
  hydrate($('#main'));
  const on = $('#main .tabs .tab.on'); if (on) on.parentElement.scrollLeft = on.offsetLeft - 16;   // スマホで選んでいるタブが見えるように
  const t = { home: 'ホーム', ideal: '理想を描く', plan: '人生設計', analysis: '現状分析', money: 'お金の計画', print: '印刷・PDF', ai: 'AI相談', log: '記録・振り返り', settings: 'データ管理・設定', more: 'その他' }[page] || (NAV.find(n => n.id === page) || {}).label;
  document.title = (welcome ? 'はじめに' : t) + '｜みちしるべ';
}
function paintSync() {
  const s = M.linked ? (M.dirty && syncState !== 'busy' && syncState !== 'need' ? (syncState === 'err' ? 'err' : 'wait') : syncState) : 'off';
  const html = `<i class="dot s-${s}"></i><span>${SYNC_SHORT[s]}</span>`;
  for (const el of $$('#sideSync,#topSync')) { el.className = el.id === 'sideSync' ? 'side-sync s-' + s : 'top-sync s-' + s; el.innerHTML = html; el.setAttribute('aria-label', '保存の状態：' + SYNC_TEXT[s]); }
}

/* ===== ボタンの処理 ===== */
let pendingHero = false;
function openAny(col, id, type) { if (col === 'goals') openGoal(id); else if (col === 'current') openCurrent(id); else if (col === 'skills') openSkill(id); else if (col === 'costs') openCost(id); else if (col === 'muses') openMuse(id); else if (col === 'scenarios') openScenario(id); else if (col === 'lifelog') openLog(id); else if (col === 'talks') openTalk(id); else openForm(col, id, type); }
const ACT = {
  closeSheet: () => closeSheet(),
  new: b => openAny(b.dataset.col, null, b.dataset.type),
  edit: (b, e) => { e.preventDefault(); openAny(b.dataset.col, b.dataset.id); },
  relAdd: b => { const box = b.closest('[data-rels]'); const err = relAdd(b.dataset.gid, box.querySelector('[data-rel-target]').value, box.querySelector('[data-rel-type]').value); if (err) { toast(err); return; } box.innerHTML = relList(b.dataset.gid); toast('つなぎました'); },
  relDel: b => { const box = b.closest('[data-rels]'); relDel(b.dataset.id); box.innerHTML = relList(b.dataset.gid); toast('つながりを外しました'); },
  gapSet: b => setGap(b.dataset.vid, b.dataset.aspect, { level: b.dataset.lv }),
  checkDismiss: b => { dismiss(b.dataset.key, true); toast('「気にしない」にしました（下の一覧から戻せます）'); },
  cfKeep: async b => { await keepNow(b.dataset.key); render(); toast('いまのままにしました'); },
  cfOther: async b => { await useOther(b.dataset.key); render(); toast('もう一方にしました（前の内容は変更の記録に残っています）'); },
  exportZip: async () => {
    toast('ZIPを作っています…');
    try { const r = await buildZip(); download(r.blob, `michishirube-${new Date().toISOString().slice(0, 10)}.zip`); toast(r.missing ? `書き出しました（この端末にない写真${r.missing}枚は入っていません。ドライブにつないで開くと入ります）` : `書き出しました（写真${r.photos}枚つき）`); }
    catch (e) { toast('書き出せませんでした'); }
  },
  exportCsv: () => { const k = ($('#csvKey') || {}).value; const c = k && csvOf(k); if (!c) return; download(new Blob([c.text], { type: 'text/csv;charset=utf-8' }), c.name); toast('CSVを書き出しました'); },
  print: () => window.print(),
  goalDone: b => { const g = get('goals', b.dataset.id); if (!g) return; const prev = g.status, pp = g.progress; update('goals', g.id, { status: 'done', progress: 100 }); toast(`「${g.title}」を達成にしました`, () => update('goals', g.id, { status: prev, progress: pp })); },
  talkNew: b => openTalk(null, { topic: b.dataset.topic, key: b.dataset.key }),
  talkGoal: b => { const g = talkToGoal(b.dataset.id); closeSheet(); if (g) toast('ふたりの計画に目標を足しました（パートナーと共有になっています）'); },
  pSeen: () => { if (S.partner) { S.partner.changed = []; S.partner.removed = 0; S.partner.u = Date.now(); persist(); } },
  shareAll: b => { for (const r of list(b.dataset.col).filter(r => r.state !== 'past')) if ((r.share === 'partner') !== !!b.dataset.on) update(b.dataset.col, r.id, { share: b.dataset.on ? 'partner' : 'private' }); toast(b.dataset.on ? 'すべて共有にしました' : 'すべて「自分だけ」にしました'); },
  shareExport: () => { const p = sharePayload(); download(new Blob([JSON.stringify(p)], { type: 'application/json' }), `michishirube-share-${new Date().toISOString().slice(0, 10)}.json`); toast('共有ファイルを書き出しました。LINEやメールで相手に送ってください'); },
  copyLink: async () => { const i = $('#myShareLink'); if (!i) return; try { await navigator.clipboard.writeText(i.value); toast('コピーしました'); } catch (e) { i.select(); toast('選んだ状態にしました。コピーしてください'); } },
  shareStop: async () => { if (!(await ask('パートナーとの共有をやめますか？\n\n相手の内容をこの端末とドライブから消し、ドライブの共有も解除します。話し合うことリストは残ります。', 'やめる', false, true))) return; try { await stopSharing(); toast('共有をやめました'); } catch (e) { toast('ログインが切れているので、ドライブの共有は解除できませんでした。ログインしてからもう一度押してください'); } },
  m1Read: async () => { toast('My100を読んでいます…'); try { await m1.readDrive(); const n = m1.autoLink(); render(); toast(`My100を読みました${n ? `（${n}件をつなぎ直しました）` : ''}`); } catch (e) { M.m100Err = e.message === 'auth' ? '' : (['notfound', 'version'].includes(e.message) ? e.message : 'read'); render(); toast(e.message === 'auth' ? 'ログインが切れています。ログインしてからもう一度押してください' : 'My100を読めませんでした'); } },
  m1Done: () => { const ids = $$('[data-m1done]:checked').map(c => c.value); const n = m1.applyDone(ids); toast(n ? `${n}件を達成にしました` : '選ばれていません'); },
  m1Unlink: async b => { if (!(await ask('My100とのつなぎを外しますか？\n（My100の目標は消えません）', '外す'))) return; await m1.unlinkGoal(b.dataset.id); render(); toast('つなぎを外しました'); },
  m1Link: () => { if (m1.link($('#m1g').value, $('#m1m').value)) toast('つなぎました'); },
  m1Copy: async () => { const t = $('#m1List'); try { await navigator.clipboard.writeText(t.value); toast('コピーしました。My100の「まとめて追加」に貼ってください'); } catch (e) { t.select(); toast('選んだ状態にしました。コピーしてください'); } },
  m1Send: async () => {
    const picks = $$('[data-m1send]:checked').map(c => { const s = $(`[data-m1year="${c.value}"]`); return { id: c.value, y: s && s.value ? +s.value : null }; });
    if (!picks.length) { toast('送る目標を選んでください'); return; }
    if (!(await ask(`${picks.length}件をMy100に送りますか？\n\nMy100のデータを読んで、合わせてから書きます。書く前の控えをドライブに取ります。`, '送る'))) return;
    toast('My100に送っています…');
    try { const n = await m1.send(picks); render(); toast(`${n}件をMy100に送りました。My100を開くと入っています`); }
    catch (e) { toast({ auth: 'ログインが切れています。ログインしてからもう一度押してください', notfound: 'ドライブにMy100のデータが見つかりませんでした', version: 'My100のデータの版がちがうので、送りませんでした' }[e.message] || 'My100に送れませんでした'); }
  },
  aiCopy: async () => {
    const t = $('#aiPrompt'); if (!t) return;
    try { await navigator.clipboard.writeText(t.value); toast('コピーしました。AIの入力欄に貼りつけてください'); }
    catch (e) { t.focus(); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { } toast(ok ? 'コピーしました' : '全部選んだ状態にしました。長押し（右クリック）でコピーしてください'); }
  },
  aiClear: () => { clearPending(); render(); },
  aiAll: b => { for (const c of $$('[data-aich]')) c.checked = !!b.dataset.on; },
  aiApply: async () => {
    const idx = $$('[data-aich]:checked').map(c => +c.dataset.aich); const save = ($('#aiSave') || {}).checked;
    if (!idx.length && !save) { toast('反映するものが選ばれていません'); return; }
    const dels = idx.length && $$('[data-aich]:checked').some(c => c.closest('.aich').querySelector('.badge.warn'));
    if (idx.length && !(await ask(`${idx.length}件を反映しますか？${dels ? '\n（削除がふくまれています）' : ''}\n\n反映する前の状態をこの端末に取っておくので、「戻す前にもどす」で取り消せます。`, '反映する', false, !!dels))) return;
    if (idx.length) await savePreRestore();
    const n = applyPicked(idx, save); render(); window.scrollTo(0, 0);
    toast(n ? `${n}件を反映しました${save ? '（相談の記録にも残しました）' : ''}` : '相談の記録に残しました');
  },
  scOpt: b => scOpt(b.closest('form'), b.dataset.op, +b.dataset.i),
  checkUndo: b => dismiss(b.dataset.key, false),
  checkGoal: b => openGoal(null, { title: '', cat: b.dataset.cat, status: 'idea' }),
  newCurrent: b => openCurrent(null, { aspect: b.dataset.aspect }),
  goalFromGap: b => {
    const v = get('visions', b.dataset.vid); if (!v) return; const k = b.dataset.aspect;
    const ideal = (v.items.find(i => i.aspect === k) || {}).text || '';
    const name = (VISION_ASPECTS.find(x => x[0] === k) || [])[1] || '';
    openGoal(null, { title: ideal.length <= 40 ? ideal : '', ideal: `${name}：${ideal}`, visionId: v.id, whenType: v.age != null ? 'age' : 'none', age: v.age, status: 'todo' });
  },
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
  switchAcc: async () => {
    if (!(await ask('別のGoogleアカウントに切りかえますか？\n\nこの端末のデータと写真を、次にログインするアカウントのドライブに入れ直します。いまのアカウントのドライブにも、データはそのまま残ります。', '切りかえる'))) return;
    if (hasTok()) { toast('写真をこの端末に集めています…'); try { await sync(); } catch (e) { } const miss = await pullAllPhotos(); if (miss && !(await ask(`ドライブから取ってこられなかった写真が${miss}枚あります。このまま切りかえると、新しいアカウントにはその写真が入りません。続けますか？`, '続ける'))) return; }
    else if (!(await ask('いまはログインが切れているので、ドライブにしかない写真は新しいアカウントに移せません（この端末にある写真は移せます）。\n先に「ログインして同期」をすると、写真も移せます。このまま続けますか？', '続ける'))) return; unlink(); connect(true); },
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
  if (k === 'goals') {
    const before = f.dataset.id ? clone(get('goals', f.dataset.id)) : null;
    const err = saveGoal(f); if (err) { toast(err); return; }
    closeSheet();
    const after = get('goals', f.dataset.id) || list('goals').reduce((a, g) => (!a || g.c > a.c ? g : a), null);
    if (after && after.status === 'done' && (!before || before.status !== 'done')) toast('達成にしました。記録・振り返りに残しますか？', () => openLog(null, { kind: 'done', title: after.title, goalId: after.id, visionId: after.visionId }), '記録する');
    else toast('保存しました');
    const imp = before ? impactsOf(before, get('goals', before.id)) : [];
    if (imp.length) openImpacts(imp);
    return;
  }
  if (k === 'impacts') { const n = applyImpacts(f); closeSheet(); render(); toast(n ? `${n}件の目標を変えました` : 'ほかの目標は変えませんでした'); return; }
  if (k === 'talks') { const err = saveTalk(f); if (err) { toast(err); return; } closeSheet(); toast('保存しました'); return; }
  if (k === 'shareName') { S.shareCfg.name = String(new FormData(f).get('name') || '').trim().slice(0, 20); S.shareCfg.u = Date.now(); persist(); toast('保存しました'); return; }
  if (k === 'shareInvite') { const em = String(new FormData(f).get('email') || '').trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { toast('メールアドレスを入れてください'); return; } if (!(await ask(`${em} を招待しますか？\n\n「パートナーと共有」にしたものだけが入ったファイルを、この人に見られるようにします。Googleからお知らせのメールが届きます。`, '招待する'))) return; try { await invite(em); render(); toast('招待しました。下の「相手に送るリンク」も伝えてください'); } catch (e) { toast(e.message === 'auth' ? 'ログインが切れています。ログインしてからもう一度押してください' : '招待できませんでした。メールアドレスを確かめてください'); } return; }
  if (k === 'shareLink') { toast('読んでいます…'); const err = await setPartnerLink(new FormData(f).get('link')); render(); toast(err || 'パートナーの共有を読みました'); return; }
  if (k === 'aiMake') { const r = makePrompt(f); if (r.err) { toast(r.err); return; } $('#aiOut').innerHTML = r.html; $('#aiOut').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (k === 'aiImport') { const err = readAnswer(new FormData(f).get('answer')); if (err) { toast(err); return; } render(); const r = $('.aires'); if (r) r.scrollIntoView({ block: 'start' }); return; }
  if (k === 'muses' || k === 'scenarios' || k === 'lifelog') { const err = { muses: saveMuse, scenarios: saveScenario, lifelog: saveLog }[k](f); if (err) { toast(err); return; } closeSheet(); toast('保存しました'); return; }
  if (k === 'skills' || k === 'costs') { const err = k === 'skills' ? saveSkill(f) : saveCost(f); if (err) { toast(err); return; } closeSheet(); toast('保存しました'); return; }
  if (k === 'current') { const err = saveCurrent(f); if (err) { toast(err); return; } closeSheet(); toast('保存しました'); return; }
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
  if (t.matches('form[data-form=goals] input[name=whenType]')) { reopenGoal(t.form); return; }
  if (t.matches('[data-gapnext]')) { setGap(t.dataset.vid, t.dataset.aspect, { next: t.value.trim() }); toast('次の一歩を保存しました'); return; }
  if (t.matches('[data-theme-pick]')) { setProfile({ theme: t.value }); document.documentElement.dataset.theme = t.value; toast('色を変えました'); return; }
  if (t.matches('[data-sharetoggle]')) { update(t.dataset.sharetoggle, t.value, { share: t.checked ? 'partner' : 'private' }); return; }
  if (t.matches('[data-shareimport]') && t.files[0]) { let obj; try { obj = JSON.parse(await t.files[0].text()); } catch (err) { toast('ファイルが読めませんでした'); return; } const err = readShare(obj); t.value = ''; if (err) { toast(err); return; } location.hash = '#partner/compare'; toast(`${S.partner.name || 'パートナー'}さんの共有を読み込みました`); return; }
  if (t.matches('[data-m1file]') && t.files[0]) { let obj; try { obj = JSON.parse(await t.files[0].text()); } catch (err) { toast('ファイルが読めませんでした'); return; } const err = m1.readFile(obj); t.value = ''; if (err) { toast(err); return; } m1.autoLink(); render(); toast('My100のファイルを読みました'); return; }
  if (t.matches('[data-aitheme]')) { setThemeScopes(t.form, t.value); return; }
  if (t.matches('[data-prpart]')) { const s = document.querySelector(`.pr-sec[data-part="${t.dataset.prpart}"]`); if (s) s.classList.toggle('pr-off', !t.checked); return; }
  if (t.matches('[data-vpick]')) { location.hash = '#analysis/compare/' + encodeURIComponent(t.value); return; }
  if (t.matches('[data-catname]')) { const n = t.value.trim(); if (n) update('cats', t.dataset.catname, { name: n }); else t.value = (get('cats', t.dataset.catname) || {}).name || ''; return; }
  if (t.matches('[data-import]')) {
    const file = t.files[0]; t.value = ''; if (!file) return;
    let obj;
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (head[0] === 0x50 && head[1] === 0x4B) { try { obj = await readExportZip(await file.arrayBuffer()); } catch (err) { toast(err.message || 'ZIPファイルとして読めませんでした'); return; } }
    else { try { obj = JSON.parse(await file.text()); } catch (err) { toast('JSONかZIPのファイルとして読めませんでした'); return; } }
    const how = await ask('読み込み方を選んでください。\n\n「合わせる」：いまのデータは消さず、ファイルの内容を足します（同じものは新しいほうを残す）。\n\n「置きかえ」を使いたいときは、合わせたあとで不要なものを消すか、ドライブのバックアップから戻してください。', '合わせる');
    if (!how) return;
    try { const r = await importMerge(obj); render(); toast(r.warn || '読み込みました。いまの状態は「戻す前にもどす」で取り消せます'); } catch (err) { toast(err.message || '読み込めませんでした'); }
  }
});
document.addEventListener('input', e => {
  if (e.target.matches('[data-calc]')) { const box = e.target.closest('.calc'); const v = k => box.querySelector(`[data-calc=${k}]`).value; box.querySelector('[data-calc-out]').textContent = calcText(v('t'), v('s'), v('m')); }
});
document.addEventListener('keydown', async e => {
  if (e.key === 'Escape' && sheetOpen()) closeSheet();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button][data-act]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});

/* ===== はじまり ===== */
(async function boot() {
  setUI({ toast, ask });
  await load();
  await loadConflicts(); await m1.loadCache();
  setAfterSync(() => (S.shareCfg.email || S.shareCfg.partnerFileId) ? shareSync() : null);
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
