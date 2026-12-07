/* 第3段階：お金の計画（要件 10章）。目標の費用・継続費用・欲しいものから、必要な資金と毎月の積立を計算する */
import { esc, num, curY } from './util.js';
import { S, list, get, add, update } from './store.js';
import { COST_TYPES } from './model.js';
import { ico, scene, openSheet } from './ui.js';
import { sheetHead, input, area, select, seg, actions, histNote, stateShare } from './forms.js';
import { goalYear, whenLabel } from './plan.js';

export const yen = n => '¥' + Math.round(+n || 0).toLocaleString('ja-JP');
const SAVE_TYPES = ['once', 'saving'];   // ためて用意するお金
/* 残りの月数：目標の年の「1月」までに用意する考え方。今年の目標なら、今年の12月までの残り */
export function monthsLeft(year, today = new Date()) {
  const y = today.getFullYear(), m = today.getMonth() + 1;
  if (!year) return null;
  if (year <= y) return Math.max(1, 12 - m + 1);
  return (year - y) * 12 - (m - 1);
}
/* 毎月の必要積立 =（目標金額 − 準備済み）÷ 残りの月数 */
export function monthlyNeed(target, saved, months) { if (!months || months <= 0) return 0; return Math.ceil(Math.max(0, (+target || 0) - (+saved || 0)) / months); }
/* お金を用意しておく年：期間の目標は「おわりの年」、それ以外は目標の年 */
export const dueYear = g => g.whenType === 'range' && g.yearEnd ? g.yearEnd : goalYear(g);
export const myPart = g => Math.round((+g.cost || 0) * ((g.myShare ?? 100) / 100));

/* 目標ごとの資金（ためて用意するもの） */
export function savingGoals() {
  return list('goals').filter(g => g.cost > 0 && SAVE_TYPES.includes(g.costType || 'once') && !['dropped'].includes(g.status)).map(g => {
    const y = dueYear(g); const target = myPart(g); const saved = +g.saved || 0; const ml = g.status === 'done' ? null : monthsLeft(y);
    return { g, y, target, saved, rest: Math.max(0, target - saved), months: ml, monthly: g.status === 'done' ? 0 : monthlyNeed(target, saved, ml) };
  }).sort((a, b) => (a.y ?? 9999) - (b.y ?? 9999));
}
/* 毎月・毎年かかるお金（目標の継続費用＋「継続費用」） */
export function runningCosts() {
  const out = [];
  for (const g of list('goals')) if (g.cost > 0 && !SAVE_TYPES.includes(g.costType || 'once') && !['dropped', 'done'].includes(g.status)) out.push({ title: g.title, type: g.costType, amount: myPart(g), from: goalYear(g), to: g.whenType === 'range' ? g.yearEnd : null, goal: g });
  for (const c of list('costs')) out.push({ title: c.title, type: c.type, amount: Math.round((+c.amount || 0) * ((c.myShare ?? 100) / 100)), from: c.startYear, to: c.endYear, cost: c });
  return out;
}
const perYear = r => r.type === 'yearly' ? r.amount : r.type === 'once' || r.type === 'saving' ? 0 : r.amount * 12;
/* 年ごとの必要額（今年から10年）。ためるお金はその年に、継続費用は期間の毎年に入れる */
export function yearly(span = 11) {
  const y0 = curY(); const rows = [];
  for (let i = 0; i < span; i++) {
    const y = y0 + i; const items = [];
    for (const s of savingGoals()) if (s.y === y && s.g.status !== 'done') items.push({ title: s.g.title, amount: s.target, big: s.target >= 300000 });
    for (const r of runningCosts()) { if (r.type === 'once') { if (r.from === y) items.push({ title: r.title, amount: r.amount, big: r.amount >= 300000 }); continue; } if ((r.from ?? y0) <= y && (r.to == null || r.to >= y)) items.push({ title: r.title, amount: perYear(r), run: true }); }
    rows.push({ y, items, total: items.reduce((s, x) => s + x.amount, 0), bigs: items.filter(x => x.big) });
  }
  return rows;
}
export function moneySummary() {
  const sg = savingGoals().filter(s => s.g.status !== 'done');
  const target = sg.reduce((s, x) => s + x.target, 0), saved = sg.reduce((s, x) => s + Math.min(x.saved, x.target), 0);
  const monthlySave = sg.reduce((s, x) => s + x.monthly, 0);
  const run = runningCosts(); const y0 = curY();
  const monthlyRun = Math.round(run.filter(r => (r.from ?? y0) <= y0 && (r.to == null || r.to >= y0)).reduce((s, r) => s + perYear(r), 0) / 12);
  return { sg, target, saved, rate: target ? Math.round(saved / target * 100) : 0, monthlySave, monthlyRun };
}

/* ===== 画面 ===== */
export function vMoney() {
  const m = moneySummary(); const rows = yearly(); const max = Math.max(1, ...rows.map(r => r.total));
  const ws = list('wishes').filter(w => ['want', 'thinking'].includes(w.status)); const wsum = ws.reduce((s, w) => s + (+w.price || 0), 0);
  const top = `<section class="card mtop"><div class="mstat"><div class="small muted">目標のために用意するお金（自分の分）</div><div class="money"><small>¥</small><span class="num-m">${(m.target).toLocaleString('ja-JP')}</span></div><div class="bar"><i style="width:${m.rate}%"></i></div><div class="small muted">準備済み ${yen(m.saved)}（${m.rate}%）・残り ${yen(m.target - m.saved)}</div></div>
    <div class="mbox"><small>毎月の必要積立</small><b>${yen(m.monthlySave)}</b><span class="muted small">目標の時期までに用意する場合</span></div>
    <div class="mbox"><small>毎月かかる継続費用</small><b>${yen(m.monthlyRun)}</b><span class="muted small">趣味・維持費など（今年）</span></div></section>`;
  const goalsList = m.sg.length ? `<div class="mlist">${m.sg.map(s => `<button type="button" class="card mrow" data-act="edit" data-col="goals" data-id="${esc(s.g.id)}"><div class="mrow-t"><b>${esc(s.g.title)}</b><span class="muted small">${esc(whenLabel(s.g))}${s.g.myShare != null && s.g.myShare < 100 ? `・自分の負担 ${s.g.myShare}%` : ''}</span></div>
    <div class="mrow-n"><span class="small">${yen(s.saved)} / ${yen(s.target)}</span><div class="bar"><i style="width:${s.target ? Math.min(100, Math.round(s.saved / s.target * 100)) : 0}%"></i></div></div>
    <div class="mrow-m">${s.g.status === 'done' ? '<span class="badge ok">達成</span>' : s.months ? `<b>${yen(s.monthly)}</b><small>/月・あと${s.months}か月</small>` : '<span class="badge dash">時期が未定</span>'}</div></button>`).join('')}</div>`
    : `<div class="empty">${scene('desk', 'empty-art')}<h3>まだ費用のある目標がありません</h3><p>目標を開いて「くわしく」の「必要な費用」を入れると、ここで準備の進み具合と毎月の積立を計算します。</p><a class="btn pri" href="#plan/goals">目標をひらく</a></div>`;
  const chart = `<div class="ychart" role="img" aria-label="年ごとの必要額">${rows.map(r => `<div class="yc ${r.bigs.length >= 2 ? 'warn' : ''}"><div class="yc-bar"><i style="height:${Math.round(r.total / max * 100)}%" title="${yen(r.total)}"></i></div><b>${r.y}</b><small>${r.total ? (r.total >= 10000 ? Math.round(r.total / 10000) + '万' : yen(r.total)) : '—'}</small></div>`).join('')}</div>
    ${rows.filter(r => r.bigs.length >= 2).map(r => `<p class="note warn">${r.y}年は大きな支出が重なっています：${r.bigs.map(b => `「${esc(b.title)}」${yen(b.amount)}`).join('、')}</p>`).join('')}`;
  const costs = list('costs').sort((a, b) => a.c - b.c);
  const costList = `<div class="bar-row"><h2 class="h2s">毎月・毎年かかるお金（趣味・経験・維持費）</h2><button type="button" class="btn" data-act="new" data-col="costs">${ico('plus', 2)}追加</button></div>
    ${costs.length ? `<div class="clist">${costs.map(c => `<button type="button" class="card crow" data-act="edit" data-col="costs" data-id="${esc(c.id)}"><b>${esc(c.title)}</b><span class="muted small">${esc(COST_TYPES[c.type])}${c.startYear ? `・${c.startYear}年〜${c.endYear || ''}` : ''}</span><span class="price">${yen(c.amount)}${c.type === 'monthly' || c.type === 'keep' ? '/月' : c.type === 'yearly' ? '/年' : ''}</span></button>`).join('')}</div>` : '<p class="muted small">ジムの会費、旅行の年間予算、習いごとなど。年ごとの必要額に入ります。</p>'}`;
  const calc = `<section class="card calc"><h2 class="h2s">積立の計算</h2><div class="calc-f"><label class="fld"><span>用意したい金額（円）</span><input inputmode="numeric" data-calc="t" placeholder="例：800000"></label><label class="fld"><span>いま準備できている額（円）</span><input inputmode="numeric" data-calc="s" placeholder="例：200000"></label><label class="fld"><span>何か月で？</span><input inputmode="numeric" data-calc="m" placeholder="例：24"></label></div><p class="calc-out" data-calc-out>金額と月数を入れると、毎月いくらためればよいかを出します。</p></section>`;
  return `<div class="page"><header class="phead"><div><div class="kick">Money</div><h1>お金の計画</h1><p>目標に入れた費用から計算します。金額は自分の負担分です。</p></div></header>
  ${top}<h2 class="h2s">目標ごとの資金</h2>${goalsList}<h2 class="h2s">年ごとの必要額（今年から10年）</h2><section class="card ycard">${chart}</section>${costList}
  ${ws.length ? `<p class="muted small">参考：欲しいもの・検討中 ${ws.length}件の合計 ${yen(wsum)}（<a href="#ideal/wishes">欲しいもの</a>）</p>` : ''}${calc}</div>`;
}
export function calcText(t, s, m) {
  t = num(t); s = num(s); m = Math.round(num(m));
  if (!t || !m) return '金額と月数を入れると、毎月いくらためればよいかを出します。';
  if (s >= t) return 'もう用意できています。';
  return `毎月 ${yen(monthlyNeed(t, s, m))} ためると、${m}か月で ${yen(t)} になります（残り ${yen(t - s)} ÷ ${m}か月）。`;
}

/* ===== 継続費用の入力 ===== */
function fCost(c = {}) {
  const y = curY();
  return `<form data-form="costs" data-id="${esc(c.id || '')}">${sheetHead(c.id ? '直す' : '毎月・毎年かかるお金を追加')}
  ${input('title', '名前', c.title, { ph: '例：ジムの会費、旅行の年間予算' })}
  ${seg('type', 'かかり方', { monthly: '毎月', yearly: '毎年', keep: '維持費（毎月）', once: '一度だけ' }, c.type || 'monthly')}
  <div class="g2">${input('amount', '金額（円）', c.amount || '', { attrs: 'inputmode="numeric"', ph: '例：8000' })}${input('myShare', '自分の負担（%）', c.myShare ?? 100, { attrs: 'inputmode="numeric" min="0" max="100"', type: 'number' })}</div>
  <div class="g2">${input('startYear', 'いつから（年）', c.startYear ?? '', { type: 'number', attrs: 'inputmode="numeric"', ph: '例：' + y, opt: true })}${input('endYear', 'いつまで（年）', c.endYear ?? '', { type: 'number', attrs: 'inputmode="numeric"', ph: '決めていなければ空', opt: true })}</div>
  ${area('notes', 'メモ', c.notes, { rows: 2, opt: true })}
  ${stateShare({ state: c.state || 'current', share: c.share || 'private' }, false)}${histNote(c)}${actions(c, 'costs')}</form>`;
}
export function openCost(id) { const c = id ? get('costs', id) : null; if (id && !c) return; openSheet(fCost(c || {}), 'お金'); }
export function saveCost(form) {
  const fd = new FormData(form); const g = k => (fd.get(k) ?? '').toString().trim(); const n = k => g(k) === '' ? null : Math.round(num(g(k)));
  const r = { title: g('title'), type: g('type') || 'monthly', amount: num(g('amount')), myShare: Math.max(0, Math.min(100, n('myShare') ?? 100)), startYear: n('startYear'), endYear: n('endYear'), notes: g('notes'), share: g('share') || 'private' };
  if (!r.title) return '名前を入れてください';
  if (!r.amount) return '金額を入れてください';
  if (r.startYear && r.endYear && r.endYear < r.startYear) return '「いつまで」は「いつから」より後にしてください';
  const id = form.dataset.id; if (id) update('costs', id, r); else add('costs', r);
  return null;
}
