/* 現状分析：いまの自分（要件 8-2）と、理想像との簡単な比較（要件 8-3 の基本） */
import { esc } from './util.js';
import { S, list, get, add, update } from './store.js';
import { VISION_ASPECTS, CONFIDENCE, GAP_LV } from './model.js';
import { vCheck } from './check.js';
import { ico, scene, openSheet } from './ui.js';
import { sheetHead, area, select, seg, stateShare, actions, histNote, input } from './forms.js';
import { nowAge } from './plan.js';

export const CUR_KINDS = { now: 'いまの状態', done: 'もうできていること', improve: '変えたいこと' };
const ASP = Object.fromEntries(VISION_ASPECTS);
const vTitle = v => v.title || (v.age != null ? v.age + '歳の自分' : (v.when || 'いつか') + 'の自分');
const sortV = vs => [...vs].sort((a, b) => (a.age ?? 999) - (b.age ?? 999));
export const TABS = [['now', 'いまの自分'], ['compare', '理想とくらべる'], ['check', '抜け漏れチェック']];

export function vAnalysis(sub, third) {
  const t = TABS.find(x => x[0] === sub) ? sub : 'now';
  const tabs = `<nav class="tabs" aria-label="現状分析の中の切り替え">${TABS.map(([k, n]) => `<a href="#analysis/${k}" class="tab ${k === t ? 'on' : ''}" ${k === t ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  const body = t === 'compare' ? vCompare(third) : t === 'check' ? vCheck() : vNow();
  return `<div class="page"><header class="phead"><div><div class="kick">Analysis</div><h1>現状分析</h1><p>いまの自分を書いて、理想と並べて見ます。</p></div></header>${tabs}${body}</div>`;
}

/* ===== いまの自分 ===== */
function vNow() {
  const cs = list('current');
  const a = nowAge();
  const addBtn = `<button type="button" class="btn pri" data-act="new" data-col="current">${ico('plus', 2)}いまの自分を書く</button>`;
  const head = `<div class="bar-row"><p class="muted">${a != null ? `いま${a}歳　｜　` : ''}${cs.length}件</p>${addBtn}</div>`;
  if (!cs.length) return `${head}<div class="empty">${scene('window', 'empty-art')}<h3>いまの自分を書いてみる</h3><p>仕事や収入、持っている資格、生活習慣、もうできていること、変えたいこと。理想像と同じ見出しで書くと、あとで並べて比べられます。</p></div>`;
  const groups = VISION_ASPECTS.map(([k, n]) => [k, n, cs.filter(c => c.aspect === k)]).filter(g => g[2].length);
  return `${head}<div class="nowgrid">${groups.map(([k, n, xs]) => `<section class="card nowcard"><h2 class="h2s">${esc(n)}</h2><ul>${xs.sort((x, y) => x.c - y.c).map(c => `<li><button type="button" class="nowitem" data-act="edit" data-col="current" data-id="${esc(c.id)}"><span class="badge ${c.kind === 'done' ? 'ok' : c.kind === 'improve' ? 'warn' : 'quiet'}">${esc(CUR_KINDS[c.kind] || '')}</span><span class="nowtext">${esc(c.text)}</span>${c.confidence !== 'sure' ? `<small class="muted">${esc(CONFIDENCE[c.confidence])}</small>` : ''}</button></li>`).join('')}</ul></section>`).join('')}</div>`;
}
function fCurrent(c = {}) {
  return `<form data-form="current" data-id="${esc(c.id || '')}">${sheetHead(c.id ? '直す' : 'いまの自分を書く', '理想像と同じ見出しを選ぶと、「理想とくらべる」で横に並びます')}
  ${select('aspect', '見出し', ASP, c.aspect || 'career')}
  ${seg('kind', '種類', CUR_KINDS, c.kind || 'now')}
  ${area('text', '内容', c.text, { rows: 3, ph: '例：事務の仕事。英語は旅行の会話くらい' })}
  ${seg('confidence', 'どれくらいたしか？', CONFIDENCE, c.confidence || 'rough')}
  ${input('basis', '根拠・メモ', c.basis, { ph: '例：去年のTOEICの点数、健康診断の結果', opt: true })}
  ${stateShare({ state: c.state || 'current', share: c.share || 'private' })}${histNote(c)}${actions(c, 'current')}</form>`;
}
export function openCurrent(id, preset) { const c = id ? get('current', id) : null; if (id && !c) return; openSheet(fCurrent(c || preset || {}), 'いまの自分'); }
export function saveCurrent(form) {
  const fd = new FormData(form); const g = k => (fd.get(k) ?? '').toString().trim(); const id = form.dataset.id;
  const r = { aspect: g('aspect') || 'other', kind: g('kind') || 'now', text: g('text'), confidence: g('confidence') || 'rough', basis: g('basis'), state: g('state') || 'current', share: g('share') || 'private' };
  if (!r.text) return '内容を入れてください';
  if (id) update('current', id, r); else add('current', r);
  return null;
}

/* ===== 理想とくらべる ===== */
export const gapOf = (vid, k) => list('gaps').find(g => g.visionId === vid && g.aspect === k);
export function setGap(vid, k, changes) { const g = gapOf(vid, k); if (g) update('gaps', g.id, changes); else add('gaps', { visionId: vid, aspect: k, ...changes }); }
export function pickVision(vid) {
  const vs = sortV(list('visions')); if (!vs.length) return null;
  const a = nowAge();
  return vs.find(v => v.id === vid) || vs.find(v => a != null && v.age != null && v.age > a && v.items.length) || vs.find(v => v.items.length) || vs[0];
}
export function gapRows(v) {
  const cs = list('current');
  return VISION_ASPECTS.map(([k, n]) => {
    const ideal = (v.items.find(i => i.aspect === k) || {}).text || '';
    const now = cs.filter(c => c.aspect === k && c.kind !== 'improve');
    const imp = cs.filter(c => c.aspect === k && c.kind === 'improve');
    return { k, n, ideal, now, imp };
  }).filter(r => r.ideal || r.now.length || r.imp.length);
}
function vCompare(vid) {
  const v = pickVision(vid);
  if (!v) return `<div class="empty">${scene('sprout', 'empty-art')}<h3>くらべる理想像がありません</h3><p>まず「理想を描く」で、なりたい年齢の自分を書いてください。</p><a class="btn pri" href="#ideal/visions">理想像を描く</a></div>`;
  const vs = sortV(list('visions'));
  const rows = gapRows(v);
  const withIdeal = rows.filter(r => r.ideal); const both = withIdeal.filter(r => r.now.length);
  const picker = `<label class="fld vpick"><span>どの理想像とくらべる？</span><select data-vpick>${vs.map(x => `<option value="${esc(x.id)}" ${x.id === v.id ? 'selected' : ''}>${esc(vTitle(x))}</option>`).join('')}</select></label>`;
  if (!rows.length) return `${picker}<div class="empty">${scene('window', 'empty-art')}<h3>まだ並べるものがありません</h3><p>理想像の「くわしく」と「いまの自分」を同じ見出しで書くと、ここに横に並びます。</p><div class="btnrow" style="justify-content:center"><button type="button" class="btn" data-act="edit" data-col="visions" data-id="${esc(v.id)}">理想像に書き足す</button><button type="button" class="btn pri" data-act="new" data-col="current">いまの自分を書く</button></div></div>`;
  const lv = k => (gapOf(v.id, k) || {}).level || 'unknown';
  const cnt = l => withIdeal.filter(r => lv(r.k) === l).length;
  return `${picker}
  <div class="gapsum"><div><b class="num-m">${cnt('ok')}</b><small>できている</small></div><div><b class="num-m">${cnt('some')}</b><small>少し足りない</small></div><div><b class="num-m">${cnt('lack')}</b><small>足りない</small></div><div><b class="num-m">${cnt('unknown')}</b><small>まだわからない</small></div></div>
  <p class="muted small">理想を書いた見出し ${withIdeal.length}つのうち、いまの自分も書いてあるのは ${both.length}つ。見出しごとに「どれくらい近い？」を選び、次の一歩を書いておけます。「目標にする」でちがいを埋める目標をつくれます。</p>
  <div class="cmp">${rows.map(r => `<section class="card cmp-row"><h2 class="h2s">${esc(r.n)}</h2>
    <div class="cmp-cols"><div class="cmp-ideal"><small>理想（${esc(vTitle(v))}）</small>${r.ideal ? `<p>${esc(r.ideal)}</p>` : `<p class="muted">まだ書いていません　<button type="button" class="lnk" data-act="edit" data-col="visions" data-id="${esc(v.id)}">書く</button></p>`}</div>
    <div class="cmp-now"><small>いま</small>${r.now.length ? r.now.map(c => `<p>${c.kind === 'done' ? '<span class="badge ok">できている</span> ' : ''}${esc(c.text)}</p>`).join('') : `<p class="muted">まだ書いていません　<button type="button" class="lnk" data-act="newCurrent" data-aspect="${esc(r.k)}">書く</button></p>`}${r.imp.map(c => `<p class="small"><span class="badge warn">変えたい</span> ${esc(c.text)}</p>`).join('')}</div></div>
    ${r.ideal ? `<div class="gapjudge"><div class="segc" role="group" aria-label="${esc(r.n)}はどれくらい近い？">${Object.entries(GAP_LV).map(([l, n]) => `<button type="button" class="gj ${lv(r.k) === l ? 'on' : ''} gj-${l}" data-act="gapSet" data-vid="${esc(v.id)}" data-aspect="${esc(r.k)}" data-lv="${l}" aria-pressed="${lv(r.k) === l}">${n}</button>`).join('')}</div>
    <label class="gapnext"><span>次の一歩</span><input data-gapnext data-vid="${esc(v.id)}" data-aspect="${esc(r.k)}" value="${esc((gapOf(v.id, r.k) || {}).next || '')}" placeholder="例：英会話の練習時間を週2回とる"></label>
    <div class="cmp-act"><button type="button" class="btn sm line" data-act="goalFromGap" data-vid="${esc(v.id)}" data-aspect="${esc(r.k)}">${ico('plus', 2)}目標にする</button></div></div>` : ''}</section>`).join('')}</div>`;
}
