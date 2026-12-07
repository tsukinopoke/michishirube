/* 第7段階：パートナー共有・共同の人生設計（要件 13章）
   ・自分のデータはそれぞれが別々に持ち、「パートナーと共有」にしたものだけを相手に渡す
   ・渡し方は2つ：① 共有ファイルを書き出して送る（確実）② Googleドライブで共有（自動で最新・本物の環境で要確認）
   ・話し合うこと（talks）は、お互いの考えを人ごとに持ち、受け取ったときに合体する */
import { esc, uid, now, today, fmtFull, clone } from './util.js';
import { S, M, list, get, add, update, remove, persist, saveMeta } from './store.js';
import { VISION_ASPECTS, LIFE_KINDS, TALK_ST, GOAL_ST, SHARE, STATES } from './model.js';
import { ico, scene, openSheet } from './ui.js';
import { sheetHead, input, area, select, seg, actions, histNote } from './forms.js';
import { whenLabel, goalYear } from './plan.js';
import { drv, hasTok } from './drive.js';

export const SHARE_COLS = [['visions', '年齢別の理想像'], ['lifestyle', '暮らし・価値観'], ['muses', '憧れ'], ['goals', '目標'], ['wishes', '欲しいもの'], ['spaces', '住まい・インテリア'], ['costs', '毎月・毎年かかるお金']];
const KEEP = { visions: ['age', 'when', 'title', 'summary', 'items'], lifestyle: ['kind', 'title', 'text', 'cats'], muses: ['name', 'kind', 'attraction', 'adopt', 'ages'], goals: ['title', 'status', 'type', 'whenType', 'age', 'year', 'yearEnd', 'event', 'priority', 'cat', 'why', 'ideal', 'cost', 'progress', 'unknowns'], wishes: ['name', 'kind', 'status', 'price'], spaces: ['name', 'kind', 'style'], costs: ['title', 'type', 'amount', 'startYear', 'endYear', 'myShare'] };
export const SHARE_FILE = 'michishirube-share.json';
const AS = Object.fromEntries(VISION_ASPECTS);

/* 自分のID（話し合いで「だれの考えか」を分けるため） */
export function me() { if (!S.shareCfg.me) { S.shareCfg.me = 'p' + uid(); S.shareCfg.u = now(); persist(); } return S.shareCfg.me; }
const partnerId = () => (S.partner || {}).id || '';
const pname = () => (S.partner || {}).name || 'パートナー';
const myname = () => S.shareCfg.name || '自分';

/* ===== 渡すもの ===== */
export function sharePayload() {
  const items = {};
  for (const [col] of SHARE_COLS) items[col] = list(col).filter(r => r.share === 'partner' && r.state !== 'past').map(r => { const x = { id: r.id, u: r.u }; for (const k of KEEP[col]) if (r[k] != null && r[k] !== '') x[k] = clone(r[k]); return x; });
  const talks = list('talks').map(t => { const x = clone(t); delete x.hist; return x; });
  const tdel = { ...S.deleted };   // どれが話し合いのIDかは相手側で判断する（IDと時刻だけ）
  return { app: 'michishirube-share', v: 1, at: now(), from: { id: me(), name: myname() }, catNames: Object.fromEntries(list('cats').map(c => [c.id, c.name])), items, talks, talksDeleted: tdel };
}
export const shareCount = () => SHARE_COLS.reduce((n, [c]) => n + list(c).filter(r => r.share === 'partner' && r.state !== 'past').length, 0);

/* ===== 受け取る ===== */
export function readShare(obj) {
  if (!obj || obj.app !== 'michishirube-share' || !obj.items || !obj.from) return 'みちしるべの共有ファイルではありません';
  if (obj.from.id && obj.from.id === S.shareCfg.me) return '自分の共有ファイルです。パートナーから届いたファイルを選んでください';
  const prev = S.partner && S.partner.id === obj.from.id ? S.partner : null;
  if (prev && obj.at && prev.at && obj.at < prev.at) return '前に読み込んだものより古いファイルです';
  const prevU = {}; if (prev) for (const xs of Object.values(prev.items || {})) for (const r of xs || []) prevU[r.id] = r.u;
  const items = {}, changed = [];
  for (const [col] of SHARE_COLS) { items[col] = (obj.items[col] || []).filter(r => r && r.id).slice(0, 500); for (const r of items[col]) if (prev && prevU[r.id] !== r.u) changed.push(r.id); }
  const removed = prev ? Object.keys(prevU).filter(id => !Object.values(items).some(xs => xs.some(r => r.id === id))).length : 0;
  S.partner = { id: obj.from.id || '', name: String(obj.from.name || '').slice(0, 40), at: obj.at || now(), catNames: obj.catNames || {}, items, changed, removed, first: !prev, readAt: now(), u: now() };
  mergeTalks(obj.talks || [], obj.talksDeleted || {});
  persist();
  return null;
}
/* 話し合うこと：記録は新しいほう、考え（views）は人ごとに新しいほうを残す */
function mergeTalks(theirs, tdel) {
  for (const t of theirs) {
    if (!t || !t.id || !String(t.id)) continue;
    if (S.deleted[t.id] >= (t.u || 0)) continue;
    const mine = S.talks.find(x => x.id === t.id);
    if (!mine) { S.talks.push(Object.assign({ hist: [] }, clone(t))); continue; }
    const views = { ...mine.views };
    for (const [pid, v] of Object.entries(t.views || {})) if (!views[pid] || (v && v.u > views[pid].u)) views[pid] = v;
    if ((t.u || 0) > (mine.u || 0)) { const h = mine.hist; Object.assign(mine, clone(t), { hist: h }); }
    mine.views = views;
  }
  for (const [id, at] of Object.entries(tdel)) { const i = S.talks.findIndex(x => x.id === id); if (i >= 0 && at >= (S.talks[i].u || 0)) { S.talks.splice(i, 1); S.deleted[id] = Math.max(S.deleted[id] || 0, at); } }
}

/* ===== Googleドライブで共有 ===== */
const fileLink = id => `https://drive.google.com/file/d/${id}/view`;
export const idFromLink = s => { s = String(s || '').trim(); const m = s.match(/\/d\/([\w-]+)/) || s.match(/[?&]id=([\w-]{10,})/) || s.match(/^([\w-]{10,})$/); return m ? m[1] : ''; };
async function myShareFile(create) {
  const fid = await drv.ensureFolder();
  if (!M.shareFileId) M.shareFileId = await drv.findFile(SHARE_FILE, fid);
  if (!M.shareFileId && create) M.shareFileId = await drv.upload({ name: SHARE_FILE, parents: [fid], description: 'みちしるべ：パートナーと共有している内容' }, new Blob([JSON.stringify(sharePayload())], { type: 'application/json' }));
  saveMeta(); return M.shareFileId;
}
/* 同期のたびに呼ぶ：自分の共有ファイルを最新にし、相手のファイルを読む */
export async function shareSync() {
  const c = S.shareCfg; if (!hasTok()) return;
  if (c.email) { try { const id = await myShareFile(true); await drv.upload({}, new Blob([JSON.stringify(sharePayload())], { type: 'application/json' }), id); M.shareErr = ''; } catch (e) { if (e.message === 'auth') throw e; M.shareErr = 'up'; } }
  if (c.partnerFileId) {
    try { const obj = await (await drv.api('files/' + c.partnerFileId + '?alt=media')).json(); if (!S.partner || obj.at > S.partner.at) readShare(obj); M.partnerErr = ''; }
    catch (e) { if (e.message === 'auth') throw e; M.partnerErr = e.message === '404' ? 'notfound' : 'read'; }
  }
  saveMeta();
}
export async function invite(email) {
  if (!hasTok()) throw new Error('auth');
  const id = await myShareFile(true);
  await drv.upload({}, new Blob([JSON.stringify(sharePayload())], { type: 'application/json' }), id);
  await drv.api(`files/${id}/permissions?sendNotificationEmail=true&emailMessage=${encodeURIComponent(`${myname()}さんから、みちしるべの共有が届きました。みちしるべの「パートナー → 共有の設定」に、このファイルのリンクを貼ってください。`)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'user', emailAddress: email }) });
  S.shareCfg.email = email; S.shareCfg.u = now(); persist();
  return fileLink(id);
}
export async function stopSharing() {
  const c = S.shareCfg;
  if (c.email && hasTok()) {
    try {
      const id = await myShareFile(false);
      if (id) {
        const j = await (await drv.api(`files/${id}/permissions?fields=permissions(id,emailAddress,role)`)).json();
        for (const p of j.permissions || []) if (p.role !== 'owner' && (!p.emailAddress || p.emailAddress.toLowerCase() === c.email.toLowerCase())) await drv.api(`files/${id}/permissions/${p.id}`, { method: 'DELETE' });
        await drv.api('files/' + id, { method: 'DELETE' }); M.shareFileId = null; saveMeta();
      }
    } catch (e) { if (e.message === 'auth') throw e; }
  }
  Object.assign(S.shareCfg, { email: '', partnerFileId: '', u: now() }); S.partner = null; persist();
}
export async function setPartnerLink(s) {
  const id = idFromLink(s); if (!id) return 'リンクからファイルの番号が読み取れませんでした';
  S.shareCfg.partnerFileId = id; S.shareCfg.u = now(); persist();
  try { await shareSync(); } catch (e) { return 'ログインが切れています。ログインしてから「相手の最新を読む」を押してください'; }
  return M.partnerErr ? 'ファイルが読めませんでした。Googleの権限の都合で読めないことがあります。そのときは「ファイルで渡す」を使ってください' : null;
}

/* ===== 画面 ===== */
export const P_TABS = [['compare', '理想の比較'], ['talks', '話し合うこと'], ['plan', 'ふたりの計画'], ['share', '共有の設定']];
export function vPartner(sub) {
  const t = P_TABS.find(x => x[0] === sub) ? sub : (S.partner ? 'compare' : 'share');
  const tabs = `<nav class="tabs" aria-label="パートナーの中の切り替え">${P_TABS.map(([k, n]) => `<a href="#partner/${k}" class="tab ${k === t ? 'on' : ''}" ${k === t ? 'aria-current="page"' : ''}>${n}${k === 'talks' && openTalks() ? `<b class="tabn">${openTalks()}</b>` : ''}</a>`).join('')}</nav>`;
  const p = S.partner;
  const news = p && !p.first && (p.changed.length || p.removed) ? `<div class="card pnew">${ico('partner')}<p><b>${esc(pname())}さんの共有が変わりました</b>（${fmtFull(p.readAt)}に受け取り）　変わった・増えたもの ${p.changed.length}件${p.removed ? `・共有をやめたもの ${p.removed}件` : ''}</p><button type="button" class="btn sm ghost" data-act="pSeen">確認した</button></div>` : '';
  return `<div class="page"><header class="phead"><div><div class="kick">Partner</div><h1>パートナー</h1><p>それぞれが自分の理想を書き、共有すると決めたものだけを見せ合います。違いは悪いことではなく、話し合うきっかけです。</p></div></header>${tabs}${news}${{ compare: vCompare, talks: vTalks, plan: vPlan, share: vShare }[t]()}</div>`;
}
const openTalks = () => list('talks').filter(t => t.status === 'notyet' || t.status === 'talking').length;
const needPartner = what => `<div class="empty">${scene('house', 'empty-art')}<h3>まだ${esc(what)}がありません</h3><p>パートナーから共有を受け取ると、ここで並べて見られます。まず「共有の設定」で、見せたいものを選んで渡しましょう。</p><a class="btn pri" href="#partner/share">共有の設定へ</a></div>`;
const isNew = id => S.partner && !S.partner.first && S.partner.changed.includes(id);
const nb = id => isNew(id) ? '<span class="badge warn">新しい</span>' : '';
const talkFor = key => list('talks').find(t => t.key === key);
const talkBtn = (key, topic) => { const t = talkFor(key); return t ? `<button type="button" class="badge ${t.status === 'agreed' ? 'ok' : t.status === 'notyet' ? 'warn' : ''} linkb" data-act="edit" data-col="talks" data-id="${esc(t.id)}">${esc(TALK_ST[t.status])}</button>` : `<button type="button" class="btn sm ghost" data-act="talkNew" data-key="${esc(key)}" data-topic="${esc(topic)}">${ico('plus')}話し合うことに</button>`; };

function vCompare() {
  const p = S.partner; if (!p) return needPartner('パートナーの共有');
  const mineV = list('visions').filter(v => v.share === 'partner' && v.state !== 'past'), theirV = p.items.visions || [];
  const vl = v => v.age != null ? `${v.age}歳` : (v.when || 'いつか');
  const asp = VISION_ASPECTS.map(([k, n]) => {
    const a = mineV.flatMap(v => v.items.filter(i => i.aspect === k).map(i => ({ v, t: i.text }))), b = theirV.flatMap(v => (v.items || []).filter(i => i.aspect === k).map(i => ({ v, t: i.text })));
    if (!a.length && !b.length) return '';
    const st = !a.length ? `<span class="badge quiet">自分は未回答</span>` : !b.length ? `<span class="badge quiet">${esc(pname())}さんは未回答</span>` : '';
    return `<div class="cmprow"><div class="cmph"><b>${esc(n)}</b>${st}${talkBtn('asp:' + k, n)}</div>
    <div class="cmpcol"><small>${esc(myname())}</small>${a.length ? a.map(x => `<p><span class="muted">${esc(vl(x.v))}</span>${esc(x.t)}</p>`).join('') : '<p class="muted">—</p>'}</div>
    <div class="cmpcol them"><small>${esc(pname())}</small>${b.length ? b.map(x => `<p><span class="muted">${esc(vl(x.v))}</span>${esc(x.t)}${nb(x.v.id)}</p>`).join('') : '<p class="muted">—</p>'}</div></div>`;
  }).join('');
  const mineL = list('lifestyle').filter(v => v.share === 'partner' && v.state !== 'past'), theirL = p.items.lifestyle || [];
  const life = Object.entries(LIFE_KINDS).map(([k, n]) => {
    const a = mineL.filter(x => x.kind === k), b = theirL.filter(x => x.kind === k);
    if (!a.length && !b.length) return '';
    const li = (xs, them) => xs.length ? xs.map(x => `<p><b>${esc(x.title || '')}</b>${x.text ? ' ' + esc(x.text) : ''}${them ? nb(x.id) : ''}</p>`).join('') : '<p class="muted">—</p>';
    return `<div class="cmprow"><div class="cmph"><b>${esc(n)}</b>${talkBtn('life:' + k, n)}</div><div class="cmpcol"><small>${esc(myname())}</small>${li(a)}</div><div class="cmpcol them"><small>${esc(pname())}</small>${li(b, 1)}</div></div>`;
  }).join('');
  const tm = p.items.muses || [];
  return `<p class="muted pnote">${esc(pname())}さんの共有：${fmtFull(p.at)}の内容　｜　自分の側には「パートナーと共有」にしたものだけを出しています</p>
  ${asp ? `<section class="grp"><h2 class="h2s">年齢別の理想（見出しごと）</h2><div class="cmp">${asp}</div></section>` : ''}
  ${life ? `<section class="grp"><h2 class="h2s">暮らし・価値観</h2><div class="cmp">${life}</div></section>` : ''}
  ${tm.length ? `<section class="grp"><h2 class="h2s">${esc(pname())}さんの憧れ</h2><div class="pmuse">${tm.map(x => `<div class="card"><b>${esc(x.name)}</b>${nb(x.id)}${x.attraction ? `<p>惹かれたところ：${esc(x.attraction)}</p>` : ''}${x.adopt ? `<p>取り入れたいところ：${esc(x.adopt)}</p>` : ''}</div>`).join('')}</div></section>` : ''}
  ${!asp && !life && !tm.length ? '<p class="muted">比べられる理想像・価値観がまだありません。お互いに「パートナーと共有」にしてみてください。</p>' : ''}`;
}

/* 話し合うこと */
function vTalks() {
  const ts = list('talks');
  const btn = `<button type="button" class="btn pri" data-act="new" data-col="talks">${ico('plus', 2)}話し合うことを追加</button>`;
  if (!ts.length) return `<div class="empty">${scene('desk', 'empty-art')}<h3>話し合うことリスト</h3><p>住む場所、お金の使い方、子どものこと、働き方。ふたりで話したいことを並べて、それぞれの考えと、決めたことを残します。「理想の比較」から追加することもできます。</p>${btn}</div>`;
  const order = ['notyet', 'talking', 'diff', 'same', 'agreed'];
  return `<div class="bar-row"><p class="muted">${ts.length}件</p>${btn}</div>${order.map(st => { const xs = ts.filter(t => t.status === st).sort((a, b) => b.u - a.u); if (!xs.length) return '';
    return `<section class="grp"><h2 class="h2s">${TALK_ST[st]}（${xs.length}）</h2><div class="talklist">${xs.map(t => { const mv = (t.views[S.shareCfg.me] || {}).text, tv = (t.views[partnerId()] || {}).text;
      return `<button type="button" class="card talk" data-act="edit" data-col="talks" data-id="${esc(t.id)}"><b>${esc(t.topic || '（話題なし）')}</b>
      <div class="talkv"><span><small>${esc(myname())}</small>${mv ? esc(mv) : '<em class="muted">まだ書いていない</em>'}</span><span><small>${esc(pname())}</small>${tv ? esc(tv) : '<em class="muted">まだ書いていない</em>'}</span></div>
      ${t.agreement ? `<p class="talka">${ico('check')}${esc(t.agreement)}</p>` : ''}${t.goalId && get('goals', t.goalId) ? `<span class="badge quiet">${ico('plan')}${esc(get('goals', t.goalId).title)}</span>` : ''}</button>`; }).join('')}</div></section>`; }).join('')}`;
}
function fTalk(t) {
  const mine = me(); const pv = (t.views || {})[partnerId()];
  return `<form data-form="talks" data-id="${esc(t.id || '')}" data-key="${esc(t.key || '')}">${sheetHead(t.id ? '話し合うこと' : '話し合うことを追加', '相手の考えは、相手が書いたものが届くと出ます')}
  ${input('topic', '話題', t.topic, { ph: '例：どこに住みたい？ 子どもは？' })}
  ${area('mine', `${myname()}の考え`, ((t.views || {})[mine] || {}).text, { rows: 3, opt: true })}
  <div class="fld"><span>${esc(pname())}さんの考え</span><p class="pview">${pv && pv.text ? esc(pv.text) : '<span class="muted">まだ届いていません</span>'}</p></div>
  ${seg('status', 'いまの状態', TALK_ST, t.status || 'notyet')}
  ${area('agreement', '決めたこと・合意したこと', t.agreement, { rows: 2, opt: true })}
  ${area('reason', 'そう決めた理由・大事にしたいこと', t.reason, { rows: 2, opt: true })}
  ${t.id && t.status === 'agreed' && !(t.goalId && get('goals', t.goalId)) ? `<button type="button" class="btn" data-act="talkGoal" data-id="${esc(t.id)}">${ico('plan')}ふたりの計画（目標）にする</button>` : ''}
  ${histNote(t)}${actions(t, 'talks')}</form>`;
}
export function openTalk(id, preset) { const t = id ? get('talks', id) : null; if (id && !t) return; openSheet(fTalk(t || preset || {}), '話し合うこと'); }
export function saveTalk(form) {
  const fd = new FormData(form); const g = k => (fd.get(k) ?? '').toString().trim();
  if (!g('topic')) return '話題を入れてください';
  const id = form.dataset.id; const old = id ? get('talks', id) : null;
  const views = { ...(old ? old.views : {}) }; const mine = me();
  if ((views[mine] || {}).text !== g('mine')) views[mine] = { text: g('mine'), u: now() };
  const r = { topic: g('topic'), status: g('status') || 'notyet', agreement: g('agreement'), reason: g('reason'), views };
  if (old) update('talks', id, r); else add('talks', { ...r, key: form.dataset.key || '' });
  return null;
}
export function talkToGoal(id) {
  const t = get('talks', id); if (!t) return null;
  const g = add('goals', { title: t.agreement || t.topic, why: t.reason, share: 'partner', status: 'todo', whenType: 'none' });
  update('talks', id, { goalId: g.id }); return g;
}

/* ふたりの計画：「パートナーと共有」の目標を、自分と相手で1本の年表に */
function vPlan() {
  const mine = list('goals').filter(g => g.share === 'partner' && g.status !== 'dropped' && g.state !== 'past').map(g => ({ g, who: 'me' }));
  const theirs = ((S.partner || {}).items || {}).goals || [];
  const all = [...mine, ...theirs.filter(g => g.status !== 'dropped').map(g => ({ g, who: 'them' }))];
  const agreed = list('talks').filter(t => t.status === 'agreed');
  if (!all.length && !agreed.length) return `<div class="empty">${scene('mountain', 'empty-art')}<h3>ふたりの計画</h3><p>「パートナーと共有」にした目標が、自分と相手の分をまとめて時期の順に並びます。話し合って合意したことも、ここから目標にできます。</p><a class="btn pri" href="#plan/goals">目標を見る</a></div>`;
  const yr = x => goalYear(x.g) ?? 99999;
  all.sort((a, b) => yr(a) - yr(b));
  const ys = [...new Set(all.map(yr))];
  return `${agreed.length ? `<section class="grp"><h2 class="h2s">合意したこと（${agreed.length}）</h2><ul class="agreed">${agreed.map(t => `<li><button type="button" class="linkish" data-act="edit" data-col="talks" data-id="${esc(t.id)}">${ico('check')}${esc(t.agreement || t.topic)}</button>${t.reason ? `<small class="muted">${esc(t.reason)}</small>` : ''}</li>`).join('')}</ul></section>` : ''}
  ${all.length ? `<section class="grp"><h2 class="h2s">目標（時期の順）</h2><ol class="ptl">${ys.map(y => `<li><div class="ptl-y">${y === 99999 ? '時期未定' : y + '年'}</div><div class="ptl-g">${all.filter(x => yr(x) === y).map(({ g, who }) => who === 'me'
    ? `<button type="button" class="card ptl-i me" data-act="edit" data-col="goals" data-id="${esc(g.id)}"><span class="badge">${esc(myname())}</span><b>${esc(g.title)}</b><small class="muted">${esc(whenLabel(g))}・${esc(GOAL_ST[g.status] || '')}</small></button>`
    : `<div class="card ptl-i them"><span class="badge quiet">${esc(pname())}</span><b>${esc(g.title)}</b>${nb(g.id)}<small class="muted">${esc(whenLabel(g))}・${esc(GOAL_ST[g.status] || '')}</small></div>`).join('')}</div></li>`).join('')}</ol>
  <p class="hint">相手の目標の「〇歳」は、相手の年齢です。</p></section>` : ''}`;
}

/* 共有の設定 */
function vShare() {
  const c = S.shareCfg; const n = shareCount();
  const groups = SHARE_COLS.map(([col, label]) => { const xs = list(col).filter(r => r.state !== 'past'); if (!xs.length) return ''; const on = xs.filter(r => r.share === 'partner').length;
    return `<details class="shgrp"><summary><b>${esc(label)}</b><span class="muted">${on} / ${xs.length}件を共有</span></summary><div class="btnrow"><button type="button" class="btn sm ghost" data-act="shareAll" data-col="${col}" data-on="1">すべて共有</button><button type="button" class="btn sm ghost" data-act="shareAll" data-col="${col}" data-on="">すべて外す</button></div>
    <ul class="shlist">${xs.map(r => `<li><label class="chk"><input type="checkbox" data-sharetoggle="${col}" value="${esc(r.id)}" ${r.share === 'partner' ? 'checked' : ''}><span>${esc(r.title || r.name || (r.age != null ? r.age + '歳の自分' : '') || r.text || '（名前なし）')}</span></label></li>`).join('')}</ul></details>`; }).join('');
  const p = S.partner;
  return `<section class="card set"><h2>${ico('partner')}あなたの呼び名</h2>
  <form data-form="shareName" class="csvrow"><label class="fld"><span>相手の画面に出る名前</span><input name="name" value="${esc(c.name)}" placeholder="例：つきの" maxlength="20"></label><button class="btn" type="submit">保存</button></form></section>

  <section class="card set"><h2>${ico('ideal')}共有するもの（${n}件）</h2>
  <p class="note">はじめは全部「自分だけ」です。相手に見せたいものにだけチェックを入れます。それぞれの画面の「共有」からも変えられます。写真・メモ・お金の細かい額（準備できている額など）は渡しません。</p>
  ${groups || '<p class="muted">まだ共有できるものがありません。</p>'}</section>

  <section class="card set"><h2>${ico('download')}渡し方① ファイルで渡す（確実）</h2>
  <p class="note">共有ファイルを書き出して、LINEやメールで送ります。相手は「相手のファイルを読み込む」で読み込みます。内容を変えたら、また送ってください。</p>
  <div class="btnrow"><button type="button" class="btn pri" data-act="shareExport">${ico('download')}共有ファイルを書き出す</button>
  <label class="btn">${ico('upload')}相手のファイルを読み込む<input type="file" accept="application/json,.json" data-shareimport hidden></label></div></section>

  <section class="card set"><h2>${ico('cloud')}渡し方② Googleドライブで共有（自動で最新）</h2>
  ${!M.linked ? '<p class="note">Googleドライブにつなぐと使えます。</p>' : `<p class="note">相手のGoogleアカウント（メール）を入れて招待すると、自分の共有ファイルが相手に共有され、同期のたびに最新になります。相手から届いたリンクを下に貼ると、相手の最新を自動で読みます。<br><b>※ Googleの権限の都合で、相手のファイルが読めないことがあります。そのときは①を使ってください。</b></p>
  ${c.email ? `<p class="acct">招待している相手：<b>${esc(c.email)}</b></p>${M.shareFileId ? `<label class="fld"><span>相手に送るリンク</span><input readonly value="${esc(fileLink(M.shareFileId))}" id="myShareLink"></label><div class="btnrow"><button type="button" class="btn sm" data-act="copyLink">リンクをコピー</button></div>` : ''}`
    : `<form data-form="shareInvite" class="csvrow"><label class="fld"><span>相手のGoogleアカウント（メール）</span><input name="email" type="email" placeholder="example@gmail.com" autocomplete="email"></label><button class="btn pri" type="submit">招待する</button></form>`}
  <form data-form="shareLink" class="csvrow"><label class="fld"><span>相手から届いたリンク</span><input name="link" value="${c.partnerFileId ? esc(fileLink(c.partnerFileId)) : ''}" placeholder="https://drive.google.com/file/d/…"></label><button class="btn" type="submit">${c.partnerFileId ? '最新を読む' : '登録して読む'}</button></form>
  ${M.partnerErr ? '<p class="note warn">相手のファイルが読めませんでした。①の「ファイルで渡す」を使ってください。</p>' : ''}`}</section>

  ${p || c.email || c.partnerFileId ? `<section class="card set"><h2>${ico('close')}共有をやめる</h2>
  <p class="note">${p ? `いま ${esc(pname())}さんの共有（${fmtFull(p.at)}の内容）を受け取っています。` : ''}やめると、この端末とドライブから相手の内容を消し、ドライブの共有も解除します。自分の「共有」のチェックはそのまま残ります。すでに相手に渡したファイルは、相手に消してもらってください。</p>
  <div class="btnrow"><button type="button" class="btn ghost danger" data-act="shareStop">共有をやめる</button></div></section>` : ''}`;
}
