/* 第4段階：シナリオ比較（要件 7章）。選択肢は「決定」ではなく「可能性」として並べる */
import { esc, num, uid } from './util.js';
import { list, get, add, update } from './store.js';
import { ico, scene, openSheet } from './ui.js';
import { sheetHead, input, area, stateShare, actions, histNote } from './forms.js';
import { yen } from './money.js';

export const OPT_MAX = 4;
/* 比べる項目（要件 7-3）。cost は数字、goalIds は目標から作る */
export const ROWS = [['cost', '必要なお金'], ['work', '仕事・働き方'], ['home', '住まい'], ['when', '実現する時期'], ['pros', 'よいところ'], ['cons', '気になるところ'], ['impact', 'ほかの目標への影響'], ['unknowns', 'まだわからないこと']];
const blankOpt = () => ({ id: uid(), name: '', cost: 0, work: '', home: '', when: '', pros: '', cons: '', impact: '', unknowns: '', goalIds: [] });

const btn = (label = 'シナリオをつくる') => `<button type="button" class="btn pri" data-act="new" data-col="scenarios">${ico('plus', 2)}${label}</button>`;
const cell = (o, k) => {
  if (k === 'cost') return o.cost ? `<span class="num-s">${yen(o.cost)}</span>` : '<span class="muted">—</span>';
  if (k === 'impact') {
    const gs = (o.goalIds || []).map(id => get('goals', id)).filter(Boolean);
    return `${o.impact ? `<p>${esc(o.impact)}</p>` : ''}${gs.length ? `<div class="meta">${gs.map(g => `<span class="badge quiet">${ico('plan')}${esc(g.title)}</span>`).join('')}</div>` : ''}` || '<span class="muted">—</span>';
  }
  return o[k] ? `<p>${esc(o[k])}</p>` : '<span class="muted">—</span>';
};
export function vScenarios() {
  const ss = list('scenarios').sort((a, b) => (a.state === 'past') - (b.state === 'past') || b.u - a.u);
  if (!ss.length) return `<div class="empty">${scene('sea', 'empty-art')}<h3>選択肢を並べて比べる</h3><p>「会社員を続ける／独立する」「都会に住む／地方に住む」など、まだ決めていない分かれ道を並べて見比べます。どれかに決める必要はありません。</p>${btn()}</div>`;
  return `<div class="bar-row"><p class="muted">${ss.length}件　｜　選択肢は「決まったこと」ではなく「ありえる道」として置いておけます</p>${btn('追加')}</div>
  ${ss.map(s => { const os = s.options || [];
    return `<section class="card scn ${s.state === 'past' ? 'dim' : ''}"><header class="scn-h"><div><h2>${esc(s.title || '（タイトルなし）')}</h2>${s.question ? `<p>${esc(s.question)}</p>` : ''}${s.basis ? `<p class="muted">${ico('plan')}分かれ道：${esc(s.basis)}</p>` : ''}</div>
    <button type="button" class="btn sm" data-act="edit" data-col="scenarios" data-id="${esc(s.id)}">${ico('text')}直す</button></header>
    <div class="scn-wrap"><table class="scn-t" style="--n:${os.length}"><thead><tr><th scope="col"><span class="sr">項目</span></th>${os.map((o, i) => `<th scope="col"><span class="scn-l">${'ABCD'[i]}</span>${esc(o.name || '選択肢' + (i + 1))}${s.leaning === o.id ? '<span class="badge">いま気になっている</span>' : ''}</th>`).join('')}</tr></thead>
    <tbody>${ROWS.map(([k, n]) => `<tr><th scope="row">${n}</th>${os.map(o => `<td>${cell(o, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    ${s.notes ? `<p class="scn-note">${esc(s.notes)}</p>` : ''}</section>`; }).join('')}`;
}

function optBlock(o, i, goals, leaning) {
  const p = `o${i}_`;
  const f = (k, label, ph) => `<label class="fld"><span>${label} <em>なくてもOK</em></span><textarea name="${p}${k}" rows="2" ${ph ? `placeholder="${esc(ph)}"` : ''}>${esc(o[k] || '')}</textarea></label>`;
  return `<fieldset class="fld optf"><legend><span class="scn-l">${'ABCD'[i]}</span>選択肢${i + 1}</legend><input type="hidden" name="${p}id" value="${esc(o.id)}">
  ${input(p + 'name', '名前', o.name, { ph: i ? '例：独立する' : '例：会社員を続ける' })}
  ${input(p + 'cost', '必要なお金（円）', o.cost || '', { attrs: 'inputmode="numeric"', opt: true })}
  ${f('work', '仕事・働き方')}${f('home', '住まい')}${input(p + 'when', '実現する時期', o.when, { ph: '例：35歳ごろ', opt: true })}
  ${f('pros', 'よいところ')}${f('cons', '気になるところ')}${f('impact', 'ほかの目標への影響')}
  ${goals.length ? `<div class="fld"><span>影響する目標 <em>なくてもOK</em></span><div class="chipset">${goals.map(g => `<label class="chk"><input type="checkbox" name="${p}goalIds" value="${esc(g.id)}" ${(o.goalIds || []).includes(g.id) ? 'checked' : ''}><span>${esc(g.title)}</span></label>`).join('')}</div></div>` : ''}
  ${f('unknowns', 'まだわからないこと')}
  <div class="optf-act"><label class="chk"><input type="radio" name="leaning" value="${esc(o.id)}" ${leaning === o.id ? 'checked' : ''}><span>いま気になっている</span></label>
  <button type="button" class="btn ghost sm" data-act="scOpt" data-op="del" data-i="${i}">${ico('trash')}この選択肢を外す</button></div></fieldset>`;
}
function fScenario(s = {}) {
  const os = s.options && s.options.length ? s.options : [blankOpt(), blankOpt()];
  const goals = list('goals').filter(g => g.status !== 'dropped');
  return `<form data-form="scenarios" data-id="${esc(s.id || '')}">${sheetHead(s.id ? 'シナリオを直す' : 'シナリオをつくる', '選択肢は2〜4つ。書けるところだけで大丈夫です')}
  ${input('title', 'タイトル', s.title, { ph: '例：30代の働き方' })}
  ${area('question', '迷っていること', s.question, { rows: 2, opt: true, ph: '例：今の会社で続けるか、独立するか' })}
  ${input('basis', '分かれ道になる時期・条件', s.basis, { ph: '例：35歳まで、子どもが生まれたら', opt: true })}
  <div class="opts">${os.map((o, i) => optBlock(o, i, goals, s.leaning)).join('')}</div>
  ${os.length < OPT_MAX ? `<button type="button" class="btn" data-act="scOpt" data-op="add">${ico('plus', 2)}選択肢を足す</button>` : ''}
  <label class="chk solo"><input type="radio" name="leaning" value="" ${!s.leaning ? 'checked' : ''}><span>どれとも決めていない</span></label>
  ${area('notes', 'メモ（話し合ったこと・考えたこと）', s.notes, { rows: 2, opt: true })}
  ${stateShare({ state: s.state || 'undecided', share: s.share || 'private' })}${histNote(s)}${actions(s, 'scenarios')}</form>`;
}
function formToScn(form) {
  const fd = new FormData(form); const g = k => (fd.get(k) ?? '').toString().trim();
  const options = [];
  for (let i = 0; i < OPT_MAX; i++) {
    if (!fd.has(`o${i}_id`)) continue; const p = `o${i}_`;
    options.push({ id: g(p + 'id'), name: g(p + 'name'), cost: num(g(p + 'cost')), work: g(p + 'work'), home: g(p + 'home'), when: g(p + 'when'), pros: g(p + 'pros'), cons: g(p + 'cons'), impact: g(p + 'impact'), unknowns: g(p + 'unknowns'), goalIds: fd.getAll(p + 'goalIds') });
  }
  return { title: g('title'), question: g('question'), basis: g('basis'), notes: g('notes'), leaning: g('leaning'), options, state: g('state') || 'undecided', share: g('share') || 'private' };
}
export function openScenario(id) { const s = id ? get('scenarios', id) : null; if (id && !s) return; openSheet(fScenario(s || {}), 'シナリオ'); }
/* 選択肢を足す・外すときは、入力の途中を残したまま入れ直す */
export function scOpt(form, op, i) {
  const d = formToScn(form); d.id = form.dataset.id || undefined;
  if (op === 'add' && d.options.length < OPT_MAX) d.options.push(blankOpt());
  if (op === 'del') { const [x] = d.options.splice(i, 1); if (x && d.leaning === x.id) d.leaning = ''; }
  const base = d.id ? Object.assign({}, get('scenarios', d.id), d) : d;
  const sc = form.closest('.sheet').scrollTop; openSheet(fScenario(base), 'シナリオ'); document.querySelector('#sheet').scrollTop = sc;
}
export function saveScenario(form) {
  const r = formToScn(form);
  r.options = r.options.filter(o => o.name || o.work || o.home || o.when || o.pros || o.cons || o.impact || o.unknowns || o.cost || o.goalIds.length);
  if (!r.title && !r.question) return 'タイトルか、迷っていることを入れてください';
  if (r.options.length < 2) return '選択肢を2つ以上入れてください（名前だけでも大丈夫です）';
  if (r.leaning && !r.options.some(o => o.id === r.leaning)) r.leaning = '';
  const id = form.dataset.id; if (id) update('scenarios', id, r); else add('scenarios', r);
  return null;
}
