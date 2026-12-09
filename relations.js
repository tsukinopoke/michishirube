/* 第2段階：目標どうしのつながり（要件 6-3）・関連図（11-2）・変更したときの影響確認（6-4） */
import { esc } from './util.js';
import { S, list, get, add, remove, update } from './store.js';
import { REL_TYPES, GOAL_ST } from './model.js';
import { ico, scene, openSheet } from './ui.js';
import { goalYear, whenLabel } from './plan.js';
import { sheetHead } from './forms.js';

/* 消えた目標につながる線は無視する */
export const rels = () => list('relations').filter(r => get('goals', r.from) && get('goals', r.to) && r.from !== r.to);
const gTitle = id => (get('goals', id) || {}).title || '';
/* 「先にやるもの → あとのもの」の順番を持つつながり */
export function orderPair(r) {
  if (r.type === 'need' || r.type === 'before') return [r.from, r.to];
  if (r.type === 'condition') return [r.to, r.from];
  return null;
}

/* ===== 目標の入力画面の中の「つながり」欄 ===== */
export function relSection(gid) {
  if (!gid) return `<div class="fld"><span>ほかの目標とのつながり</span><p class="hint">保存したあと、もう一度開くと、ほかの目標とつなげられます。</p></div>`;
  return `<fieldset class="fld relbox"><legend>ほかの目標とのつながり</legend><div data-rels>${relList(gid)}</div></fieldset>`;
}
export function relList(gid) {
  const mine = rels().filter(r => r.from === gid || r.to === gid);
  const others = list('goals').filter(g => g.id !== gid && g.status !== 'dropped');
  const items = mine.map(r => {
    const out = r.from === gid; const other = out ? r.to : r.from; const lab = REL_TYPES[r.type][out ? 0 : 1];
    return `<li><span>この目標は <b>「${esc(gTitle(other))}」</b>${esc(lab)}</span><button type="button" class="icon-btn sm" data-act="relDel" data-id="${esc(r.id)}" data-gid="${esc(gid)}" aria-label="このつながりを外す">${ico('close')}</button></li>`;
  }).join('');
  const addRow = others.length ? `<div class="reladd"><span>この目標は</span>
    <select data-rel-target aria-label="つなげる目標">${others.map(g => `<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('')}</select>
    <select data-rel-type aria-label="つながりの種類">${Object.entries(REL_TYPES).map(([k, v]) => `<option value="${k}">${esc(v[0])}</option>`).join('')}</select>
    <button type="button" class="btn sm" data-act="relAdd" data-gid="${esc(gid)}">${ico('plus', 2)}つなぐ</button></div>` : '<p class="hint">ほかの目標をつくると、つなげられます。</p>';
  return `${items ? `<ul class="rellist">${items}</ul>` : ''}${addRow}`;
}
export function relAdd(gid, to, type) {
  if (!to || to === gid) return 'つなげる目標を選んでください';
  const dup = rels().find(r => r.type === type && ((r.from === gid && r.to === to) || (['parallel', 'choice'].includes(type) && r.from === to && r.to === gid)));
  if (dup) return 'もうつながっています';
  add('relations', { from: gid, to, type });
  return null;
}
export const relDel = id => remove('relations', id);

/* ===== 気をつけたいところ（順番の逆転・両方進行中の「どちらか」など） ===== */
export function relIssues() {
  const out = [];
  for (const r of rels()) {
    const a = get('goals', r.from), b = get('goals', r.to);
    const op = orderPair(r);
    if (op) {
      const pre = get('goals', op[0]), post = get('goals', op[1]); const yp = goalYear(pre), yq = goalYear(post);
      if (yp && yq && yp > yq && !['done', 'dropped'].includes(pre.status)) out.push({ kind: 'order', r, text: `「${pre.title}」（${yp}年）が、あとにやる「${post.title}」（${yq}年）より後になっています` });
    }
    if (r.type === 'choice' && a.status === 'doing' && b.status === 'doing') out.push({ kind: 'choice', r, text: `どちらかを選ぶ「${a.title}」と「${b.title}」が、両方とも進行中です` });
    if (r.type === 'parallel') { const ya = goalYear(a), yb = goalYear(b); if (ya && yb && Math.abs(ya - yb) > 1) out.push({ kind: 'parallel', r, text: `同時に進めたい「${a.title}」と「${b.title}」の時期が${Math.abs(ya - yb)}年はなれています` }); }
  }
  return out;
}

/* ===== 影響の確認：保存した目標の時期・状態が変わったとき、つながっている目標への提案を出す（自動では変えない） ===== */
export function shiftGoal(g, d) {
  if (g.whenType === 'age' && g.age != null) return { age: g.age + d };
  if ((g.whenType === 'year' || g.whenType === 'range') && g.year) return { year: g.year + d, ...(g.yearEnd ? { yearEnd: g.yearEnd + d } : {}) };
  return null;
}
export function impactsOf(before, after) {
  if (!before || !after) return [];
  const out = []; const y0 = goalYear(before), y1 = goalYear(after);
  const mine = rels().filter(r => r.from === after.id || r.to === after.id);
  if (y0 && y1 && y0 !== y1) {
    const d = y1 - y0;
    for (const r of mine) {
      const op = orderPair(r); const otherId = r.from === after.id ? r.to : r.from; const o = get('goals', otherId); const yo = goalYear(o);
      if (!o || ['done', 'dropped'].includes(o.status) || !yo) continue;
      const ch = shiftGoal(o, d); if (!ch) continue;
      if (op && op[0] === after.id && yo < y1) out.push({ id: o.id, change: ch, text: `「${o.title}」は「${after.title}」のあとにやる目標です。いまは${whenLabel(o)}。${d > 0 ? d + '年うしろ' : -d + '年まえ'}にずらしますか？` });
      else if (op && op[1] === after.id && yo > y1) out.push({ id: o.id, change: ch, text: `「${o.title}」は「${after.title}」より先にやる目標です。いまは${whenLabel(o)}。${d > 0 ? d + '年うしろ' : -d + '年まえ'}にずらしますか？` });
      else if (r.type === 'parallel' && yo !== y1) out.push({ id: o.id, change: ch, text: `「${o.title}」は同時に進めたい目標です。いまは${whenLabel(o)}。いっしょにずらしますか？` });
    }
  }
  if (after.status === 'dropped' && before.status !== 'dropped') {
    for (const r of mine) { const op = orderPair(r); if (op && op[0] === after.id) { const o = get('goals', op[1]); if (o && !['done', 'dropped'].includes(o.status)) out.push({ id: o.id, change: { status: 'hold' }, text: `「${o.title}」は、やめた「${after.title}」が先に必要な目標でした。「保留」にしますか？` }); } }
  }
  if (after.status === 'doing' && before.status !== 'doing') {
    for (const r of mine) if (r.type === 'choice') { const o = get('goals', r.from === after.id ? r.to : r.from); if (o && o.status === 'doing') out.push({ id: o.id, change: { status: 'hold' }, text: `「${o.title}」とはどちらかを選ぶ目標です。「${o.title}」を「保留」にしますか？` }); }
  }
  /* 同じ年に大きな費用が重なるとき（お知らせだけ） */
  if (y1 && after.cost > 0 && (y1 !== y0 || before.cost !== after.cost)) {
    const same = list('goals').filter(g => g.id !== after.id && g.cost > 0 && goalYear(g) === y1 && !['done', 'dropped'].includes(g.status));
    if (same.length) out.push({ id: '', change: null, text: `${y1}年は「${same.map(g => g.title).join('」「')}」にも費用がかかります（合計 ¥${(same.reduce((s, g) => s + g.cost, 0) + after.cost).toLocaleString('ja-JP')}）` });
  }
  return out;
}
let pending = [];
export function openImpacts(list_) {
  pending = list_;
  openSheet(`<form data-form="impacts">${sheetHead('ほかの目標への影響', '保存した内容は、もう反映されています。下の提案は、選んだものだけ反映します')}
  <ul class="implist">${list_.map((x, i) => `<li>${x.change ? `<label class="impchk"><input type="checkbox" name="imp" value="${i}"><span>${esc(x.text)}</span></label>` : `<p class="impinfo">${ico('money')}${esc(x.text)}</p>`}</li>`).join('')}</ul>
  <div class="sh-actions"><span></span><div><button type="button" class="btn ghost" data-act="closeSheet">${list_.some(x => x.change) ? 'どれも変えない' : '閉じる'}</button>${list_.some(x => x.change) ? '<button type="submit" class="btn pri">選んだものを反映</button>' : ''}</div></div></form>`, '影響の確認');
}
export function applyImpacts(form) {
  const idx = new FormData(form).getAll('imp').map(Number); let n = 0;
  for (const i of idx) { const x = pending[i]; if (x && x.id && x.change) { update('goals', x.id, x.change); n++; } }
  pending = [];
  return n;
}

/* ===== 関連図 ===== */
const NW = 210, NH = 60, CG = 64, RG = 16, PAD = 20;
const EDGE = { need: { c: '#D4899F', d: '', l: '必要' }, before: { c: '#D4899F', d: '6 4', l: '先に' }, condition: { c: '#4C6A92', d: '6 4', l: '条件' }, parallel: { c: '#4A7661', d: '', l: '同時' }, affects: { c: '#848C9A', d: '2 4', l: '影響' }, choice: { c: '#A8474F', d: '8 4 2 4', l: 'どちらか' } };
const cut = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
export function vMap() {
  const rs = rels(); const gs = list('goals').filter(g => g.status !== 'dropped');
  const linked = new Set(rs.flatMap(r => [r.from, r.to]));
  const nodes = gs.filter(g => linked.has(g.id) || g.visionId);
  if (!rs.length && !gs.some(g => g.visionId)) return `<div class="empty">${scene('mountain', 'empty-art')}<h3>まだつながりがありません</h3><p>目標を開いて「ほかの目標とのつながり」でつなぐと、ここに図ができます。「どの理想像のため？」を選んだ目標も、理想像とつながって表示されます。</p><a class="btn pri" href="#plan/goals">目標をひらく</a></div>`;
  /* 列：先にやるものほど左。理想像は一番右 */
  const lvl = Object.fromEntries(nodes.map(g => [g.id, 0]));
  const pairs = rs.map(orderPair).filter(Boolean);
  for (let i = 0; i < nodes.length; i++) { let ch = false; for (const [a, b] of pairs) if (lvl[a] != null && lvl[b] != null && lvl[b] < lvl[a] + 1) { lvl[b] = lvl[a] + 1; ch = true; } if (!ch) break; }
  const maxL = Math.max(0, ...Object.values(lvl));
  const cols = Array.from({ length: maxL + 1 }, () => []);
  for (const g of nodes) cols[Math.min(lvl[g.id], maxL)].push(g);
  cols.forEach(c => c.sort((a, b) => (goalYear(a) ?? 9999) - (goalYear(b) ?? 9999)));
  const vids = [...new Set(nodes.map(g => g.visionId).filter(v => v && get('visions', v)))];
  const pos = {};
  cols.forEach((c, i) => c.forEach((g, j) => { pos[g.id] = { x: PAD + i * (NW + CG), y: PAD + 24 + j * (NH + RG) }; }));
  const vx = PAD + (maxL + 1) * (NW + CG);
  vids.forEach((v, j) => { pos['v:' + v] = { x: vx, y: PAD + 24 + j * (NH + RG) }; });
  const rows = Math.max(...cols.map(c => c.length), vids.length, 1);
  const W = vx + (vids.length ? NW : -CG) + PAD, H = PAD * 2 + 24 + rows * (NH + RG);
  const path = (a, b) => {
    const p = pos[a], q = pos[b]; if (!p || !q) return '';
    if (p.x === q.x) { const x = p.x + NW, y1 = p.y + NH / 2, y2 = q.y + NH / 2; return `M${x} ${y1}C${x + 40} ${y1} ${x + 40} ${y2} ${x} ${y2}`; }
    const [s, e] = p.x < q.x ? [p, q] : [q, p];
    const x1 = s.x + NW, y1 = s.y + NH / 2, x2 = e.x, y2 = e.y + NH / 2, m = (x1 + x2) / 2;
    return `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`;
  };
  const edges = rs.map(r => { const op = orderPair(r); const [a, b] = op || [r.from, r.to]; const st = EDGE[r.type];
    return `<path d="${path(a, b)}" fill="none" stroke="${st.c}" stroke-width="1.5" ${st.d ? `stroke-dasharray="${st.d}"` : ''} ${op ? 'marker-end="url(#arw)"' : ''}><title>${esc(gTitle(r.from))} ${esc(REL_TYPES[r.type][0])} ${esc(gTitle(r.to))}</title></path>`; }).join('')
    + nodes.filter(g => g.visionId && pos['v:' + g.visionId]).map(g => `<path d="${path(g.id, 'v:' + g.visionId)}" fill="none" stroke="#EEC3CF" stroke-width="1.2" marker-end="url(#arwv)"/>`).join('');
  const gnode = g => { const p = pos[g.id]; return `<g class="mnode" data-act="edit" data-col="goals" data-id="${esc(g.id)}" tabindex="0" role="button" aria-label="${esc(g.title)}を開く"><rect x="${p.x}" y="${p.y}" width="${NW}" height="${NH}" rx="12" fill="#fff" stroke="${g.status === 'doing' ? '#5D76A6' : '#D9DEE6'}" stroke-width="${g.status === 'doing' ? 1.6 : 1}" ${['idea', 'hold'].includes(g.status) ? 'stroke-dasharray="4 3"' : ''}/><text x="${p.x + 14}" y="${p.y + 25}" font-size="13" font-weight="500" fill="#232A38">${esc(cut(g.title, 14))}</text><text x="${p.x + 14}" y="${p.y + 45}" font-size="11" fill="#626B7B">${esc(GOAL_ST[g.status])}・${esc(cut(whenLabel(g), 12))}</text></g>`; };
  const vnode = vid => { const v = get('visions', vid); const p = pos['v:' + vid]; const t = v.title || (v.age != null ? v.age + '歳の自分' : 'いつかの自分');
    return `<g class="mnode" data-act="edit" data-col="visions" data-id="${esc(vid)}" tabindex="0" role="button" aria-label="${esc(t)}を開く"><rect x="${p.x}" y="${p.y}" width="${NW}" height="${NH}" rx="30" fill="#FBF6F6" stroke="#EBD6D6"/><text x="${p.x + 18}" y="${p.y + 25}" font-size="11" fill="#A0566C">理想像</text><text x="${p.x + 18}" y="${p.y + 44}" font-size="13" font-weight="500" fill="#232A38">${esc(cut(t, 13))}</text></g>`; };
  const heads = cols.map((c, i) => c.length ? `<text x="${PAD + i * (NW + CG)}" y="${PAD + 8}" font-size="11" fill="#626B7B">${i === 0 ? '先にやること' : i === maxL ? 'そのあと' : ''}</text>` : '').join('') + (vids.length ? `<text x="${vx}" y="${PAD + 8}" font-size="11" fill="#A0566C">めざす理想像</text>` : '');
  const svg = `<svg class="mapsvg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="group" aria-label="目標どうしのつながりの図"><defs><marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#5D76A6"/></marker><marker id="arwv" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="#EEC3CF"/></marker></defs>${heads}${edges}${cols.flat().map(gnode).join('')}${vids.map(vnode).join('')}</svg>`;
  const issues = relIssues();
  const loose = gs.filter(g => !linked.has(g.id) && !g.visionId);
  return `${issues.length ? `<div class="issues">${issues.map(x => `<p>${ico('clock')}${esc(x.text)}</p>`).join('')}</div>` : ''}
  <div class="mapwrap">${svg}</div>
  <ul class="maplegend">${Object.entries(EDGE).map(([k, st]) => `<li><svg width="34" height="10" aria-hidden="true"><path d="M2 5H30" stroke="${st.c}" stroke-width="1.6" ${st.d ? `stroke-dasharray="${st.d}"` : ''}/></svg>${esc(REL_TYPES[k][0].replace(/^(のために|より|が|と|に)/, ''))}</li>`).join('')}<li><svg width="34" height="10" aria-hidden="true"><path d="M2 5H30" stroke="#EEC3CF" stroke-width="1.4"/></svg>理想像のため</li></ul>
  ${loose.length ? `<p class="muted small">つながりのない目標：${loose.map(g => `<button type="button" class="lnk" data-act="edit" data-col="goals" data-id="${esc(g.id)}">${esc(g.title)}</button>`).join('　')}</p>` : ''}`;
}
