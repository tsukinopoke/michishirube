/* 人生設計：年表・目標・資格・関連図・シナリオ（要件 6・7・9・11章） */
import { esc, num, curY, yearAtAge } from './util.js';
import { S, list, get, add, update } from './store.js';
import { GOAL_TYPES, GOAL_ST, PRIORITY, WHEN_TYPES, COST_TYPES } from './model.js';
import { vSkills, skillsOfGoal } from './skills.js';
import { ico, phImg, scene, ageScene, openSheet } from './ui.js';
import { sheetHead, input, area, select, seg, stateShare, photoField, actions, histNote } from './forms.js';
import { relSection, vMap } from './relations.js';
import { vScenarios } from './scenarios.js';
import { vMy100 } from './my100.js';

const by = () => S.profile.birthYear;
export const nowAge = () => { const b = by(); if (!b) return null; const d = new Date(); let a = d.getFullYear() - b; if (S.profile.birthMonth && d.getMonth() + 1 < S.profile.birthMonth) a--; return a; };
/* 目標の時期を「西暦の年」にそろえる（わからなければ null） */
export function goalYear(g) {
  if (g.whenType === 'age' && g.age != null) return yearAtAge(by(), g.age);
  if ((g.whenType === 'year' || g.whenType === 'range') && g.year) return g.year;
  return null;
}
export function whenLabel(g) {
  const b = by();
  if (g.whenType === 'age' && g.age != null) return `${g.age}歳${b ? `（${b + g.age}年）` : ''}`;
  if (g.whenType === 'year' && g.year) return `${g.year}年${b ? `（${g.year - b}歳）` : ''}`;
  if (g.whenType === 'range' && g.year) return `${g.year}〜${g.yearEnd || ''}年`;
  if (g.whenType === 'event' && g.event) return g.event;
  return '時期は未定';
}
const vTitle = v => v.title || (v.age != null ? v.age + '歳の自分' : (v.when || 'いつか') + 'の自分');
const catName = id => (get('cats', id) || {}).name || '';
const stBadge = s => `<span class="badge ${s === 'done' ? 'ok' : s === 'doing' ? '' : s === 'hold' || s === 'idea' ? 'dash' : 'quiet'}">${esc(GOAL_ST[s] || '')}</span>`;
const addGoalBtn = (label = '目標を追加') => `<button type="button" class="btn pri" data-act="new" data-col="goals">${ico('plus', 2)}${label}</button>`;

export const PLAN_TABS = [['timeline', '年表'], ['goals', '目標'], ['skills', '資格・スキル'], ['map', '関連図'], ['scenario', 'シナリオ'], ['my100', 'My100']];
export function vPlan(sub, third) {
  const t = PLAN_TABS.find(x => x[0] === sub) ? sub : 'timeline';
  const tabs = `<nav class="tabs" aria-label="人生設計の中の切り替え">${PLAN_TABS.map(([k, n]) => `<a href="#plan/${k}" class="tab ${k === t ? 'on' : ''}" ${k === t ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  const body = t === 'goals' ? vGoals(third) : t === 'timeline' ? vTimeline() : t === 'map' ? vMap() : t === 'skills' ? vSkills() : t === 'my100' ? vMy100() : vScenarios();
  return `<div class="page"><header class="phead"><div><div class="kick">Life plan</div><h1>人生設計</h1><p>時期が決まっていない目標も、そのまま置いておけます。</p></div></header>${tabs}${body}</div>`;
}
function vLater(t) {
  const txt = t === 'map' ? ['目標どうしのつながりを図で見る画面です。', '「実現するために必要」「先に終わらせる」「どちらかを選ぶ」などのつながりを線で表します。', '第2段階'] : ['「会社員を続ける／独立する」など、未来の選択肢を並べて比べる画面です。', '必要なお金・時期・ほかの目標への影響を比べます。', '第4段階'];
  return `<section class="card soon">${scene(t === 'map' ? 'mountain' : 'sea', 'soon-art')}<div><span class="badge dash">${txt[2]}で使えるようになります</span><p class="lead">${txt[0]}</p><p class="note">${txt[1]}</p></div></section>`;
}

/* ===== 目標の一覧 ===== */
const FILTERS = [['all', 'すべて'], ['doing', '進行中'], ['todo', 'まだ'], ['idea', '検討中'], ['hold', '保留'], ['done', '達成'], ['dropped', 'やめた']];
const sortGoals = gs => [...gs].sort((a, b) => (goalYear(a) ?? 99999) - (goalYear(b) ?? 99999) || ({ high: 0, mid: 1, low: 2 }[a.priority] - { high: 0, mid: 1, low: 2 }[b.priority]) || a.c - b.c);
function vGoals(filter) {
  const all = list('goals'); const f = FILTERS.find(x => x[0] === filter) ? filter : 'all';
  if (!all.length) return `<div class="empty">${scene('house', 'empty-art')}<h3>まだ目標がありません</h3><p>理想像を見ながら、「そのために何をする？」を書いていきます。時期や中身が決まっていなくても大丈夫です。</p>${addGoalBtn('目標をつくる')}</div>`;
  const gs = sortGoals(all.filter(g => f === 'all' ? g.status !== 'dropped' : g.status === f));
  const cnt = k => all.filter(g => g.status === k).length;
  return `<div class="bar-row"><div class="fchips" role="group" aria-label="状態でしぼりこむ">${FILTERS.map(([k, n]) => `<a href="#plan/goals/${k}" class="fchip ${k === f ? 'on' : ''}" ${k === f ? 'aria-current="true"' : ''}>${n}${k === 'all' ? '' : `<b>${cnt(k)}</b>`}</a>`).join('')}</div>${addGoalBtn()}</div>
  ${gs.length ? `<div class="glist">${gs.map(goalCard).join('')}</div>` : '<p class="muted">この状態の目標はありません。</p>'}`;
}
export function goalCard(g) {
  const v = g.visionId ? get('visions', g.visionId) : null;
  return `<button type="button" class="card gcard ${g.status === 'dropped' ? 'dim' : ''}" data-act="edit" data-col="goals" data-id="${esc(g.id)}">
    <div class="gcard-when"><span class="${g.whenType === 'none' ? 'muted' : ''}">${esc(whenLabel(g))}</span></div>
    <div class="gcard-b"><h3>${esc(g.title)}</h3>
    <div class="meta">${stBadge(g.status)}<span class="badge quiet">${esc(GOAL_TYPES[g.type] || '')}</span>${g.priority === 'high' ? '<span class="badge warn">優先度 高</span>' : ''}${g.cat ? `<span class="badge quiet">${esc(catName(g.cat))}</span>` : ''}${v ? `<span class="badge quiet">${ico('ideal')}${esc(vTitle(v))}</span>` : ''}${g.unknowns ? '<span class="badge dash">未確定あり</span>' : ''}</div>
    ${g.status !== 'idea' && g.status !== 'dropped' ? `<div class="gprog"><div class="bar"><i style="width:${Math.max(0, Math.min(100, +g.progress || 0))}%"></i></div><span>${+g.progress || 0}%</span></div>` : ''}</div></button>`;
}

/* ===== 目標の入力 ===== */
function fGoal(g = {}) {
  const wt = g.whenType || 'none';
  const vs = Object.fromEntries(list('visions').sort((a, b) => (a.age ?? 999) - (b.age ?? 999)).map(v => [v.id, vTitle(v)]));
  const cats = Object.fromEntries(list('cats').filter(c => !c.hidden).sort((a, b) => a.order - b.order).map(c => [c.id, c.name]));
  const b = by(); const y0 = curY();
  const ageHint = b ? `（いま${y0 - b}歳）` : '';
  return `<form data-form="goals" data-id="${esc(g.id || '')}">${sheetHead(g.id ? '目標を直す' : '目標をつくる', '書けるところだけで大丈夫です。あとから足せます')}
  ${input('title', '目標', g.title, { ph: '例：英語で日常会話ができるようになる' })}
  ${seg('status', '状態', GOAL_ST, g.status || 'todo')}
  ${select('type', '目標の種類', GOAL_TYPES, g.type || 'once')}
  ${seg('whenType', 'いつごろ？', WHEN_TYPES, wt)}
  <div class="g2">
    ${wt === 'age' ? input('age', '何歳までに' + ageHint, g.age ?? '', { type: 'number', attrs: 'min="0" max="120" inputmode="numeric"', ph: '例：35' }) : ''}
    ${wt === 'year' ? input('year', '何年までに', g.year ?? '', { type: 'number', attrs: `min="1900" max="2200" inputmode="numeric"`, ph: '例：' + (y0 + 3) }) : ''}
    ${wt === 'range' ? input('year', 'はじめ（年）', g.year ?? '', { type: 'number', attrs: 'inputmode="numeric"', ph: '例：' + (y0 + 4) }) + input('yearEnd', 'おわり（年）', g.yearEnd ?? '', { type: 'number', attrs: 'inputmode="numeric"', ph: '例：' + (y0 + 9) }) : ''}
    ${wt === 'event' ? input('event', 'どんな出来事のあと？', g.event, { ph: '例：結婚後、転職してから' }) : ''}
  </div>
  <div class="g2">${Object.keys(vs).length ? select('visionId', 'どの理想像のため？', vs, g.visionId, { none: '指定しない', opt: true }) : ''}${select('cat', '人生カテゴリー', cats, g.cat, { none: '指定しない', opt: true })}</div>
  ${relSection(g.id)}
  ${area('why', '目的・理由（なぜやりたい？）', g.why, { rows: 2, opt: true })}
  ${area('ideal', 'どうなったら「できた」？', g.ideal, { rows: 2, opt: true })}
  <details class="more-f" ${g.cost || g.saved || g.skills || g.exp || g.unknowns || g.detail || g.notes ? 'open' : ''}><summary>くわしく（お金・必要なこと・未確定のこと）</summary>
  ${select('priority', '優先度', PRIORITY, g.priority || 'mid')}
  <fieldset class="fld moneyf"><legend>お金</legend>
  <div class="g2">${input('cost', '必要な費用（円）', g.cost || '', { attrs: 'inputmode="numeric"', ph: '例：300000', opt: true })}${select('costType', 'かかり方', COST_TYPES, g.costType || 'once')}</div>
  <div class="g2">${input('saved', 'いま準備できている額（円）', g.saved || '', { attrs: 'inputmode="numeric"', opt: true })}${input('myShare', '自分の負担（%）', g.myShare ?? 100, { type: 'number', attrs: 'min="0" max="100" inputmode="numeric"' })}</div>
  ${input('spent', '実際に使った額（円）', g.spent || '', { attrs: 'inputmode="numeric"', opt: true })}
  <p class="hint">「一度だけ」「将来のための積立」は、時期までに必要な毎月の積立を「お金の計画」で計算します。パートナーと分けるときは、自分の負担の割合を入れます。</p></fieldset>
  ${g.id && skillsOfGoal(g.id).length ? `<div class="fld"><span>この目標に関係する資格・スキル</span><div class="chips">${skillsOfGoal(g.id).map(k => `<span class="chip">${esc(k.name)}</span>`).join('')}</div></div>` : ''}
  <label class="fld"><span>進み具合 <output>${+g.progress || 0}%</output></span><input type="range" name="progress" min="0" max="100" step="5" value="${+g.progress || 0}" oninput="this.previousElementSibling.querySelector('output').textContent=this.value+'%'"></label>
  ${area('skills', '必要な知識・スキル・資格', g.skills, { rows: 2, opt: true })}
  ${area('exp', '必要な経験', g.exp, { rows: 2, opt: true })}
  ${area('unknowns', 'まだ決まっていないこと', g.unknowns, { rows: 2, opt: true, ph: '例：どの資格にするか、費用は会社が出すか' })}
  ${area('detail', 'くわしい内容', g.detail, { rows: 2, opt: true })}
  ${area('notes', 'メモ', g.notes, { rows: 2, opt: true })}
  ${photoField(g.photos)}</details>
  ${stateShare({ state: g.state || 'current', share: g.share || 'private' })}${histNote(g)}${actions(g, 'goals')}</form>`;
}
export function openGoal(id, preset) {
  const g = id ? get('goals', id) : null; if (id && !g) return;
  openSheet(fGoal(g || preset || {}), '目標');
}
function formToGoal(fd) {
  const g = k => (fd.get(k) ?? '').toString().trim();
  const n = k => g(k) === '' ? null : Math.round(num(g(k)));
  let photos = []; try { photos = JSON.parse(fd.get('photos') || '[]'); } catch (e) { }
  return { title: g('title'), status: g('status') || 'todo', type: g('type') || 'once', whenType: g('whenType') || 'none', age: n('age'), year: n('year'), yearEnd: n('yearEnd'), event: g('event'),
    visionId: g('visionId'), cat: g('cat'), why: g('why'), ideal: g('ideal'), priority: g('priority') || 'mid', cost: num(g('cost')), costType: g('costType') || 'once', saved: num(g('saved')), spent: num(g('spent')), myShare: g('myShare') === '' ? 100 : Math.max(0, Math.min(100, num(g('myShare')))), progress: Math.max(0, Math.min(100, num(g('progress')))),
    skills: g('skills'), exp: g('exp'), unknowns: g('unknowns'), detail: g('detail'), notes: g('notes'), photos, state: g('state') || 'current', share: g('share') || 'private' };
}
/* 「いつごろ？」を切りかえたら、入力の途中を残したまま入れ直す */
export function reopenGoal(form) {
  const d = formToGoal(new FormData(form)); const id = form.dataset.id;
  const base = id ? Object.assign({}, get('goals', id), d) : d;
  const sc = form.closest('.sheet').scrollTop; openSheet(fGoal(base), '目標'); document.querySelector('#sheet').scrollTop = sc;
}
export function saveGoal(form) {
  const r = formToGoal(new FormData(form)); const id = form.dataset.id;
  if (!r.title) return '目標を入れてください';
  if (r.whenType === 'age' && r.age == null) r.whenType = 'none';
  if ((r.whenType === 'year' || r.whenType === 'range') && !r.year) r.whenType = 'none';
  if (r.whenType === 'range' && r.yearEnd && r.yearEnd < r.year) return 'おわりの年は、はじめの年より後にしてください';
  if (r.whenType === 'event' && !r.event) r.whenType = 'none';
  if (r.status === 'done' && !id) r.progress = 100;
  if (id) update('goals', id, r); else add('goals', r);
  return null;
}

/* ===== 年表（年齢と西暦を併記。理想像と目標を時期ごとに並べる） ===== */
function vTimeline() {
  const b = by(); const a = nowAge(); const y0 = curY();
  const vs = list('visions'); const gs = list('goals').filter(g => g.status !== 'dropped');
  if (!vs.length && !gs.length) return `<div class="empty">${scene('sprout', 'empty-art')}<h3>年表はまだ空です</h3><p>理想像や目標に年齢・時期を入れると、ここに並びます。</p><div class="btnrow" style="justify-content:center"><a class="btn" href="#ideal/visions">理想像を描く</a>${addGoalBtn()}</div></div>`;
  const rows = {}; const evt = []; const none = [];
  const put = (y, item) => { (rows[y] = rows[y] || []).push(item); };
  for (const v of vs) { const y = yearAtAge(b, v.age); if (y) put(y, { k: 'v', r: v }); else if (v.age != null) put('a' + v.age, { k: 'v', r: v }); else none.push({ k: 'v', r: v }); }
  for (const g of gs) { const y = goalYear(g); if (y) put(y, { k: 'g', r: g }); else if (g.whenType === 'age' && g.age != null) put('a' + g.age, { k: 'g', r: g }); else if (g.whenType === 'event' && g.event) evt.push({ k: 'g', r: g }); else none.push({ k: 'g', r: g }); }
  if (b && !rows[y0]) rows[y0] = [];
  const keys = Object.keys(rows).sort((x, y) => (x[0] === 'a' ? +x.slice(1) * 1000 : +x) - (y[0] === 'a' ? +y.slice(1) * 1000 : +y));
  const item = it => it.k === 'v'
    ? `<button type="button" class="tli tli-v" data-act="edit" data-col="visions" data-id="${esc(it.r.id)}"><span class="tli-ph">${it.r.photos && it.r.photos[0] ? phImg(it.r.photos[0]) : scene(ageScene(it.r.age))}</span><span><small>理想像</small><b>${esc(vTitle(it.r))}</b>${it.r.summary ? `<em>${esc(it.r.summary)}</em>` : ''}</span></button>`
    : `<button type="button" class="tli tli-g" data-act="edit" data-col="goals" data-id="${esc(it.r.id)}"><span class="tli-dot s-${esc(it.r.status)}"></span><span><small>目標・${esc(GOAL_ST[it.r.status])}${it.r.whenType === 'range' ? `・${esc(whenLabel(it.r))}` : ''}</small><b>${esc(it.r.title)}</b></span></button>`;
  const head = k => {
    if (k[0] === 'a') return `<div class="tly"><span class="num-m">${k.slice(1)}</span><small>歳</small></div>`;
    const y = +k; const ag = b ? y - b : null; const isNow = y === y0;
    return `<div class="tly ${isNow ? 'now' : ''}">${ag != null ? `<span class="num-m">${ag}</span><small>歳</small>` : ''}<span class="tly-y">${y}年${isNow ? '<br>今' : ''}</span></div>`;
  };
  const noBirth = !b ? `<p class="note warn">生まれた年が入っていないので、年齢で決めたものは年齢順・西暦で決めたものは西暦順に並べています。<a href="#settings">設定で入れる</a>と、年齢と西暦がそろいます。</p>` : '';
  return `<div class="bar-row"><p class="muted">理想像 ${vs.length}件・目標 ${gs.length}件</p>${addGoalBtn()}</div>${noBirth}
  <ol class="tlv">${keys.map(k => `<li class="tlv-row ${!rows[k].length ? 'empty-row' : ''}">${head(k)}<div class="tlv-items">${rows[k].length ? rows[k].map(item).join('') : '<span class="muted small">いまここ</span>'}</div></li>`).join('')}
  ${evt.length ? `<li class="tlv-row"><div class="tly"><span class="tly-y">出来事を<br>基準に</span></div><div class="tlv-items">${evt.map(it => item(it).replace('<small>目標・', `<small>${esc(it.r.event)}・`)).join('')}</div></li>` : ''}
  ${none.length ? `<li class="tlv-row someday"><div class="tly"><b>いつか</b><span class="tly-y">時期未定</span></div><div class="tlv-items">${none.map(item).join('')}</div></li>` : ''}</ol>`;
}
