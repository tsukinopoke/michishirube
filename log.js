/* 第4段階：記録・振り返り（要件 12章）。実際にやったこと・考えの変化を残し、変更の記録をまとめて見る */
import { esc, today } from './util.js';
import { S, list, get, add, update } from './store.js';
import { LOG_KINDS, STATES, GOAL_ST } from './model.js';
import { ico, phImg, scene, openSheet } from './ui.js';
import { sheetHead, input, area, select, seg, photoField, stateShare, actions, histNote, FIELD_NAMES } from './forms.js';
import { LABEL } from './ideal.js';

export const LOG_TABS = [['entries', 'できごと'], ['changes', '変更の記録']];
export function vLog(sub, third) {
  const t = LOG_TABS.find(x => x[0] === sub) ? sub : 'entries';
  const tabs = `<nav class="tabs" aria-label="記録・振り返りの中の切り替え">${LOG_TABS.map(([k, n]) => `<a href="#log/${k}" class="tab ${k === t ? 'on' : ''}" ${k === t ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  return `<div class="page"><header class="phead"><div><div class="kick">Life log</div><h1>記録・振り返り</h1><p>やったこと、行った場所、考えが変わったこと。あとから見返せるように残します。</p></div></header>${tabs}${t === 'changes' ? vChanges() : vEntries(third)}</div>`;
}

/* ===== できごと（月ごと） ===== */
const btn = `<button type="button" class="btn pri" data-act="new" data-col="lifelog">${ico('plus', 2)}記録する</button>`;
const ym = d => (d || '').slice(0, 7);
const ymLabel = k => { const [y, m] = k.split('-'); return m ? `${y}年${+m}月` : '日付なし'; };
function vEntries(filter) {
  const all = list('lifelog');
  if (!all.length) return `<div class="empty">${scene('window', 'empty-art')}<h3>まだ記録がありません</h3><p>できたこと、訪れた場所、新しく興味をもったこと、考えが変わったこと。写真とひとことだけでも残しておくと、あとで振り返れます。</p>${btn}</div>`;
  const f = LOG_KINDS[filter] ? filter : 'all';
  const xs = all.filter(x => f === 'all' || x.kind === f).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.c - a.c);
  const months = [...new Set(xs.map(x => ym(x.date)))];
  const cnt = k => all.filter(x => x.kind === k).length;
  const chips = [['all', 'すべて'], ...Object.entries(LOG_KINDS).filter(([k]) => cnt(k))];
  return `<div class="bar-row"><div class="fchips" role="group" aria-label="種類でしぼりこむ">${chips.map(([k, n]) => `<a href="#log/entries/${k}" class="fchip ${k === f ? 'on' : ''}" ${k === f ? 'aria-current="true"' : ''}>${esc(n)}${k === 'all' ? '' : `<b>${cnt(k)}</b>`}</a>`).join('')}</div>${btn}</div>
  ${months.map(m => `<section class="lgmonth"><h2 class="h2s">${ymLabel(m)}</h2><div class="lglist">${xs.filter(x => ym(x.date) === m).map(entry).join('')}</div></section>`).join('')}`;
}
function entry(x) {
  const g = x.goalId ? get('goals', x.goalId) : null; const v = x.visionId ? get('visions', x.visionId) : null;
  const d = x.date ? new Date(x.date + 'T00:00') : null;
  return `<button type="button" class="card lgcard" data-act="edit" data-col="lifelog" data-id="${esc(x.id)}">
  <div class="lgdate">${d ? `<b>${d.getDate()}</b><small>${['日', '月', '火', '水', '木', '金', '土'][d.getDay()]}</small>` : '<small>—</small>'}</div>
  <div class="lgbody"><span class="badge ${x.kind === 'changed' ? 'dash' : 'quiet'}">${esc(LOG_KINDS[x.kind] || '')}</span><h3>${esc(x.title || '（タイトルなし）')}</h3>${x.text ? `<p>${esc(x.text)}</p>` : ''}
  ${g || v ? `<div class="meta">${g ? `<span class="badge quiet">${ico('plan')}${esc(g.title)}</span>` : ''}${v ? `<span class="badge quiet">${ico('ideal')}${esc(v.title || (v.age != null ? v.age + '歳の自分' : 'いつかの自分'))}</span>` : ''}</div>` : ''}</div>
  ${x.photos[0] ? `<div class="lgph">${phImg(x.photos[0], '')}</div>` : ''}</button>`;
}
function fLog(x = {}) {
  const goals = Object.fromEntries(list('goals').filter(g => g.status !== 'dropped').map(g => [g.id, g.title]));
  const vs = Object.fromEntries(list('visions').sort((a, b) => (a.age ?? 999) - (b.age ?? 999)).map(v => [v.id, v.title || (v.age != null ? v.age + '歳の自分' : (v.when || 'いつか') + 'の自分')]));
  return `<form data-form="lifelog" data-id="${esc(x.id || '')}">${sheetHead(x.id ? '記録を直す' : '記録する', '写真とひとことだけでも大丈夫です')}
  ${input('date', '日付', x.date || today(), { type: 'date' })}
  ${seg('kind', '種類', LOG_KINDS, x.kind || 'done')}
  ${input('title', 'タイトル', x.title, { ph: '例：はじめて一人で海外へ行った' })}
  ${area('text', x.kind === 'changed' ? '何がどう変わった？ そのきっかけは？' : '感想・メモ', x.text, { rows: 4, opt: true })}
  ${photoField(x.photos || [])}
  <div class="g2">${Object.keys(goals).length ? select('goalId', '関係する目標', goals, x.goalId, { none: '指定しない', opt: true }) : ''}${Object.keys(vs).length ? select('visionId', '関係する理想像', vs, x.visionId, { none: '指定しない', opt: true }) : ''}</div>
  ${stateShare({ share: x.share || 'private' }, false)}${histNote(x)}${actions(x, 'lifelog')}</form>`;
}
export function openLog(id, preset) { const x = id ? get('lifelog', id) : null; if (id && !x) return; openSheet(fLog(x || preset || {}), '記録'); }
export function saveLog(form) {
  const fd = new FormData(form); const g = k => (fd.get(k) ?? '').toString().trim();
  let photos = []; try { photos = JSON.parse(fd.get('photos') || '[]'); } catch (e) { }
  const r = { date: g('date'), kind: g('kind') || 'done', title: g('title'), text: g('text'), photos, goalId: g('goalId'), visionId: g('visionId'), share: g('share') || 'private' };
  if (!r.title && !r.text && !r.photos.length) return 'タイトル・感想・写真のどれかを入れてください';
  const id = form.dataset.id; if (id) update('lifelog', id, r); else add('lifelog', r);
  return null;
}

/* ===== 変更の記録：各記録の hist（変わる前の値）と「過去の考え」をまとめて見る ===== */
const HIST_COLS = ['visions', 'lifestyle', 'spaces', 'wishes', 'clips', 'muses', 'goals', 'current', 'skills', 'costs', 'scenarios', 'lifelog'];
const LBL = { ...LABEL, muses: '憧れ', scenarios: 'シナリオ', lifelog: '記録' };
export const recName = (col, r) => r.title || r.name || r.text || (r.age != null ? r.age + '歳の自分' : '') || r.when || '（名前なし）';
const short = s => { s = String(s); return s.length > 60 ? s.slice(0, 60) + '…' : s; };
function beforeText(col, k, v) {
  if (v == null || v === '') return '（空）';
  if (k === 'state') return STATES[v] || v;
  if (k === 'status' && col === 'goals') return GOAL_ST[v] || v;
  if (typeof v === 'string' || typeof v === 'number') return short(v);
  return null;   // 配列や入れ子は「変更あり」だけ見せる
}
export function changes() {
  const out = [];
  for (const col of HIST_COLS) for (const r of list(col)) for (const h of r.hist || []) out.push({ col, r, at: h.at, f: h.f });
  return out.sort((a, b) => b.at - a.at);
}
function vChanges() {
  const cs = changes().slice(0, 80);
  const past = HIST_COLS.flatMap(col => list(col).filter(r => r.state === 'past').map(r => ({ col, r })));
  if (!cs.length && !past.length) return `<div class="empty">${scene('mountain', 'empty-art')}<h3>まだ変更の記録はありません</h3><p>理想像や目標を書き直すと、変わる前の内容がここに残ります。考えが変わったことも、消さずに振り返れます。</p></div>`;
  return `${past.length ? `<section class="grp"><h2 class="h2s">過去の考え（${past.length}件）</h2><p class="muted">状態を「過去の考え」にしたものです。消さずに残してあります。</p><div class="pastlist">${past.map(({ col, r }) => `<button type="button" class="card pastrow" data-act="edit" data-col="${col}" data-id="${esc(r.id)}"><span class="badge quiet">${esc(LBL[col] || '')}</span><b>${esc(short(recName(col, r)))}</b></button>`).join('')}</div></section>` : ''}
  ${cs.length ? `<section class="grp"><h2 class="h2s">書き直した記録（新しい順）</h2><ol class="chlist">${cs.map(c => `<li class="chrow"><time>${new Date(c.at).toLocaleDateString('ja-JP')}</time><div><button type="button" class="linkish" data-act="edit" data-col="${c.col}" data-id="${esc(c.r.id)}"><span class="badge quiet">${esc(LBL[c.col] || '')}</span>${esc(short(recName(c.col, c.r)))}</button>
    <ul>${Object.entries(c.f).map(([k, v]) => { const t = beforeText(c.col, k, v); return `<li>${esc(FIELD_NAMES[k] || k)}を変更${t != null ? `<span class="was">前：${esc(t)}</span>` : ''}</li>`; }).join('')}</ul></div></li>`).join('')}</ol></section>` : ''}`;
}
