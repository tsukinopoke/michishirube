/* 第6段階：AI相談（要件 15章）
   このアプリからAIには直接つながない（サーバー・APIキー・お金がいらない）。
   ① 相談文をつくる → 自分でChatGPT・Claude・Geminiに貼る
   ② AIの答えを貼る → 追加・変更・削除の案を1件ずつ確かめて、選んだものだけ反映する */
import { esc, num, clone, today, fmtFull } from './util.js';
import { S, list, get, add, update, remove } from './store.js';
import { VISION_ASPECTS, LIFE_KINDS, STATES, GOAL_TYPES, GOAL_ST, PRIORITY, WHEN_TYPES, COST_TYPES, CONFIDENCE, SKILL_KINDS, SKILL_ST, MUSE_KINDS, LOG_KINDS, GAP_LV } from './model.js';
import { CUR_KINDS } from './analysis.js';
import { nowAge, whenLabel } from './plan.js';
import { moneySummary } from './money.js';
import { ico, scene } from './ui.js';
import { FIELD_NAMES } from './forms.js';
import { LABEL } from './ideal.js';

/* ===== 相談のテーマ ===== */
export const THEMES = {
  ideal: ['理想像を整理したい', 'ばらばらに書いた理想像や価値観を整理して、抜けている視点を教えてください。', ['visions', 'lifestyle', 'muses']],
  goals: ['理想から目標を立てたい', '理想像に近づくための目標を、時期と一緒に考えるのを手伝ってください。', ['visions', 'goals', 'current', 'skills']],
  order: ['優先順位・順番を考えたい', 'たくさんある目標の優先順位と、取り組む順番を一緒に考えてください。', ['goals', 'skills', 'money']],
  money: ['お金の計画を見直したい', '目標に必要なお金と積立の計画に、無理や抜けがないか見てください。', ['goals', 'costs', 'money']],
  choice: ['分かれ道で迷っている', 'シナリオ比較に書いた選択肢について、考える観点や、まだ確かめるべきことを教えてください。', ['scenarios', 'goals', 'visions']],
  gap: ['理想と今の差を埋めたい', '理想像といまの自分のちがいを見て、次の一歩を一緒に考えてください。', ['visions', 'current', 'gaps']],
  review: ['振り返りをしたい', '最近の記録や考えの変化から、うまくいっていることと見直したいことを教えてください。', ['lifelog', 'goals', 'visions']],
  free: ['自由に相談', '', ['visions', 'goals']]
};
export const SCOPES = [['visions', '年齢別の理想像'], ['lifestyle', '暮らし・価値観'], ['muses', '憧れ'], ['goals', '目標'], ['current', 'いまの自分'], ['gaps', '理想と現状の判定'], ['skills', '資格・スキル'], ['costs', '毎月・毎年かかるお金'], ['money', 'お金の計画のまとめ'], ['scenarios', 'シナリオ比較'], ['lifelog', '記録・振り返り']];

/* ===== AIが変えてよい項目（これ以外は取り込まない） =====
   s：文字 / i：整数 / p：0〜100 / e：決まった値 / c：カテゴリーID / cs：カテゴリーIDの一覧 / r：ほかの記録のID / rs：IDの一覧 / items：理想像の中身 */
const AS = Object.fromEntries(VISION_ASPECTS);
export const SCHEMA = {
  visions: { need: ['title', 'summary', 'age', 'when'], f: { age: ['i'], when: ['s'], title: ['s'], summary: ['s'], items: ['items'], state: ['e', STATES] } },
  lifestyle: { need: ['title', 'text'], f: { kind: ['e', LIFE_KINDS], title: ['s'], text: ['s'], cats: ['cs'], state: ['e', STATES] } },
  muses: { need: ['name'], f: { name: ['s'], kind: ['e', MUSE_KINDS], desc: ['s'], attraction: ['s'], adopt: ['s'], ages: ['s'], actions: ['s'], cats: ['cs'] } },
  goals: { need: ['title'], f: { title: ['s'], status: ['e', GOAL_ST], type: ['e', GOAL_TYPES], whenType: ['e', WHEN_TYPES], age: ['i'], year: ['i'], yearEnd: ['i'], event: ['s'], priority: ['e', PRIORITY], cat: ['c'], visionId: ['r', 'visions'], why: ['s'], ideal: ['s'], cost: ['i'], costType: ['e', COST_TYPES], saved: ['i'], progress: ['p'], skills: ['s'], exp: ['s'], unknowns: ['s'], detail: ['s'], notes: ['s'], state: ['e', STATES] } },
  current: { need: ['text'], f: { aspect: ['e', AS], kind: ['e', CUR_KINDS], text: ['s'], confidence: ['e', CONFIDENCE], basis: ['s'] } },
  skills: { need: ['name'], f: { name: ['s'], kind: ['e', SKILL_KINDS], status: ['e', SKILL_ST], year: ['i'], priority: ['e', PRIORITY], cost: ['i'], progress: ['p'], goalIds: ['rs', 'goals'], notes: ['s'] } },
  costs: { need: ['title'], f: { title: ['s'], type: ['e', COST_TYPES], amount: ['i'], startYear: ['i'], endYear: ['i'], cat: ['c'], notes: ['s'] } }
};
const NOTE_FIELDS = new Set(['notes', 'detail', 'memo', 'basis', 'desc']);

/* ===== 相談文をつくる ===== */
const pick = (r, keys, o) => { const x = { id: r.id }; for (const k of keys) { if (o.noNotes && NOTE_FIELDS.has(k)) continue; const v = r[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length) || v === 0 && k !== 'age') continue; x[k] = v; } return x; };
const keep = (r, o) => !(o.noPast && r.state === 'past');
export function payload(scopes, o = {}) {
  const d = {};
  const live = col => list(col).filter(r => keep(r, o));
  const a = nowAge();
  if (o.age !== 'none') d.わたし = a != null ? { いまの年齢: a, 今年: new Date().getFullYear() } : { 今年: new Date().getFullYear() };
  for (const col of scopes) {
    if (SCHEMA[col]) d[col] = live(col).map(r => pick(r, Object.keys(SCHEMA[col].f), o));
    if (col === 'goals') d.goals.forEach(g => { g.時期 = whenLabel(get('goals', g.id)); });
    if (col === 'gaps') d.gaps = list('gaps').map(g => ({ visionId: g.visionId, aspect: g.aspect, 判定: GAP_LV[g.level], 次の一歩: g.next || undefined }));
    if (col === 'money') { const m = moneySummary(); d.お金のまとめ = { 必要な資金_自分の負担分: m.target, 準備できている額: m.saved, 毎月の積立のめやす: m.monthlySave, 毎月かかるお金: m.monthlyRun }; }
    if (col === 'scenarios') d.scenarios = live('scenarios').map(s => ({ id: s.id, title: s.title, 迷っていること: s.question || undefined, 分かれ道: s.basis || undefined, 選択肢: s.options.map(op => { const x = {}; for (const k of ['name', 'cost', 'work', 'home', 'when', 'pros', 'cons', 'impact', 'unknowns']) if (op[k]) x[k] = op[k]; if (s.leaning === op.id) x.いま気になっている = true; return x; }) }));
    if (col === 'lifelog') d.lifelog = [...list('lifelog')].sort((x, y) => (y.date || '').localeCompare(x.date || '')).slice(0, 40).map(x => ({ 日付: x.date, 種類: LOG_KINDS[x.kind], title: x.title, text: o.noNotes ? undefined : (x.text || undefined) }));
  }
  if (scopes.some(c => SCHEMA[c] && ['cats', 'cat'].some(k => k in SCHEMA[c].f))) d.カテゴリー = Object.fromEntries(list('cats').filter(c => !c.hidden).map(c => [c.id, c.name]));
  return d;
}
function schemaText(cols) {
  const t = { s: '文字', i: '整数（円・年・歳）', p: '0〜100の整数', c: 'カテゴリーのID（「カテゴリー」を参照）', cs: 'カテゴリーIDの配列', items: '[{"aspect": 見出し, "text": 文字}] の配列' };
  return cols.filter(c => SCHEMA[c]).map(c => `- ${c}（${LBL[c]}）：` + Object.entries(SCHEMA[c].f).map(([k, [ty, ex]]) => `${k}=${ty === 'e' ? Object.keys(ex).join('|') : ty === 'r' ? `${ex}のID` : ty === 'rs' ? `${ex}のIDの配列` : t[ty]}`).join('、')).join('\n') +
    (cols.some(c => c === 'visions' || c === 'current') ? `\n- 見出し（aspect）：${VISION_ASPECTS.map(([k, n]) => `${k}=${n}`).join('、')}` : '');
}
const LBL = { ...LABEL, gaps: '理想と現状の判定', money: 'お金のまとめ' };
export function buildPrompt({ theme, question, scopes, opts }) {
  const th = THEMES[theme] || THEMES.free;
  const data = payload(scopes, opts);
  const editable = scopes.filter(c => SCHEMA[c]);
  return `あなたは、人生設計を一緒に考える相談相手です。以下は、私が「みちしるべ」という人生設計のアプリに書いている内容です。

## 相談したいこと
テーマ：${th[0]}
${question || th[1] || '（自由に）'}

## 答え方のお願い
1. まず、ふつうの文章で、日本語でやさしく答えてください。決めつけず、いくつかの考え方や「まだ決めなくてよいこと」もあれば教えてください。
2. アプリに反映するとよさそうな追加・変更・削除があれば、答えのいちばん最後に、次の形のJSONを \`\`\`json のコードブロックで1つだけ書いてください。なければ書かなくて大丈夫です。
   - 私があとで1件ずつ確かめてから反映します。削除は、本当に必要なときだけにしてください。
   - 変更（update）は、変えたい項目だけを書いてください。id は下のデータにあるものを使ってください。
   - 新しく足す（add）ものには id を書かないでください。

\`\`\`json
{ "michishirube_ai": 1, "changes": [
  { "op": "add", "col": "goals", "data": { "title": "…", "whenType": "age", "age": 35 }, "reason": "理由" },
  { "op": "update", "col": "goals", "id": "既存のID", "data": { "priority": "high" }, "reason": "理由" },
  { "op": "delete", "col": "goals", "id": "既存のID", "reason": "理由" }
] }
\`\`\`
${editable.length ? `使える col と項目：\n${schemaText(editable)}` : '（今回送った内容には、アプリで変えられる項目がありません。文章だけで答えてください）'}

## 私のデータ
${JSON.stringify(data, null, 1)}
`;
}

/* ===== 答えを読む ===== */
export function extractJson(text) {
  const blocks = [...String(text).matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map(m => m[1]);
  const cands = [...blocks.reverse()];
  const i = String(text).indexOf('"michishirube_ai"'); if (i >= 0) { const s = text.lastIndexOf('{', i); let depth = 0; for (let j = s; j < text.length; j++) { if (text[j] === '{') depth++; else if (text[j] === '}' && --depth === 0) { cands.push(text.slice(s, j + 1)); break; } } }
  for (const c of cands) { try { const o = JSON.parse(c.trim()); if (o && Array.isArray(o.changes)) return o; } catch (e) { } }
  return null;
}
export function adviceOf(text) {
  let s = String(text).replace(/```(?:json)?[\s\S]*?```/gi, '');
  const i = s.indexOf('"michishirube_ai"'); if (i >= 0) { const j = s.lastIndexOf('{', i); if (j >= 0) s = s.slice(0, j); }
  return s.trim();
}
function clean(col, raw) {
  const out = {}, skipped = [];
  for (const [k, v] of Object.entries(raw || {})) {
    const sp = SCHEMA[col].f[k]; if (!sp) { skipped.push(k); continue; }
    const [ty, ex] = sp; let x;
    if (ty === 's') x = v == null ? '' : String(v).slice(0, 2000);
    else if (ty === 'i') x = v == null || v === '' ? null : Math.round(num(v));
    else if (ty === 'p') x = Math.max(0, Math.min(100, Math.round(num(v))));
    else if (ty === 'e') { if (!(v in ex)) { skipped.push(k); continue; } x = v; }
    else if (ty === 'c') { if (v && !get('cats', v)) { skipped.push(k); continue; } x = v || ''; }
    else if (ty === 'cs') x = (Array.isArray(v) ? v : []).filter(id => get('cats', id));
    else if (ty === 'r') { if (v && !get(ex, v)) { skipped.push(k); continue; } x = v || ''; }
    else if (ty === 'rs') x = (Array.isArray(v) ? v : []).filter(id => get(ex, id));
    else if (ty === 'items') x = (Array.isArray(v) ? v : []).filter(i => i && AS[i.aspect] && i.text).map(i => ({ aspect: i.aspect, text: String(i.text).slice(0, 2000) }));
    out[k] = x;
  }
  return { data: out, skipped };
}
const alive = (col, id) => list(col).some(r => r.id === id);
/* 答えの changes を、確かめられる形にする。だめなものは理由つきで ng にする */
export function review(obj) {
  return (obj.changes || []).slice(0, 40).map((c, i) => {
    const base = { i, op: c && c.op, col: c && c.col, id: c && c.id, reason: c && c.reason ? String(c.reason).slice(0, 500) : '' };
    if (!c || !['add', 'update', 'delete'].includes(c.op)) return { ...base, ng: '追加・変更・削除のどれでもありません' };
    if (!SCHEMA[c.col]) return { ...base, ng: `「${c.col}」はAIから変えられない種類です` };
    if (c.op !== 'add' && !alive(c.col, c.id)) return { ...base, ng: '対象の記録が見つかりません（もう消したか、IDがちがいます）' };
    if (c.op === 'delete') return base;
    const { data, skipped } = clean(c.col, c.data);
    if (c.op === 'update') { const cur = get(c.col, c.id); for (const k of Object.keys(data)) if (JSON.stringify(cur[k] ?? null) === JSON.stringify(data[k] ?? null)) delete data[k]; }
    if (!Object.keys(data).length) return { ...base, skipped, ng: c.op === 'update' ? '変わる項目がありません' : '入れられる項目がありません' };
    if (c.op === 'add' && !SCHEMA[c.col].need.some(k => data[k] != null && data[k] !== '')) return { ...base, skipped, ng: '名前やタイトルがありません' };
    return { ...base, data, skipped };
  });
}

/* ===== 画面 ===== */
let pending = null;     // { items, advice, theme, question }
let lastAsk = null;     // 最後につくった相談文のテーマ
export const AI_TABS = [['make', '相談文をつくる'], ['import', '答えを取り込む'], ['history', '相談の記録']];
export function vAi(sub) {
  const t = AI_TABS.find(x => x[0] === sub) ? sub : 'make';
  const tabs = `<nav class="tabs" aria-label="AI相談の中の切り替え">${AI_TABS.map(([k, n]) => `<a href="#ai/${k}" class="tab ${k === t ? 'on' : ''}" ${k === t ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  return `<div class="page"><header class="phead"><div><div class="kick">AI</div><h1>AI相談</h1><p>相談文をつくって、ふだん使っているAI（ChatGPT・Claude・Geminiなど）に自分で貼ります。このアプリからAIに直接送ることはありません。</p></div></header>${tabs}${{ make: vMake, import: vImport, history: vHistory }[t]()}</div>`;
}
function vMake() {
  const th = Object.entries(THEMES);
  return `<form class="card aimake" data-form="aiMake">
  <fieldset class="fld"><legend>テーマ</legend><div class="chipset">${th.map(([k, [n]], i) => `<label class="chk"><input type="radio" name="theme" value="${k}" ${i === 0 ? 'checked' : ''} data-aitheme><span>${n}</span></label>`).join('')}</div></fieldset>
  <label class="fld"><span>相談したいこと <em>なくてもOK（テーマの文が入ります）</em></span><textarea name="question" rows="3" placeholder="${esc(THEMES.ideal[1])}"></textarea></label>
  <fieldset class="fld"><legend>AIに見せる内容（選んだものだけを相談文に入れます）</legend><div class="chipset" data-aiscopes>${SCOPES.map(([k, n]) => `<label class="chk"><input type="checkbox" name="scope" value="${k}" ${THEMES.ideal[2].includes(k) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
  <fieldset class="fld"><legend>見せないもの</legend><div class="chipset">
  <label class="chk"><input type="checkbox" name="noNotes" checked><span>メモ・くわしい内容</span></label>
  <label class="chk"><input type="checkbox" name="noPast" checked><span>「過去の考え」にしたもの</span></label>
  <label class="chk"><input type="checkbox" name="noAge"><span>いまの年齢</span></label></div>
  <p class="hint">名前・生まれた年・写真・URL・パートナーとの共有の設定は、いつも入れません。</p></fieldset>
  <div class="btnrow"><button type="submit" class="btn pri">${ico('ai')}相談文をつくる</button></div></form>
  <div id="aiOut"></div>`;
}
export function makePrompt(form) {
  const fd = new FormData(form);
  const theme = fd.get('theme') || 'free', question = String(fd.get('question') || '').trim(), scopes = fd.getAll('scope');
  if (!scopes.length && !question) return { err: '相談したいことを書くか、見せる内容を1つ以上選んでください' };
  const text = buildPrompt({ theme, question, scopes, opts: { noNotes: fd.get('noNotes') === 'on', noPast: fd.get('noPast') === 'on', age: fd.get('noAge') === 'on' ? 'none' : '' } });
  lastAsk = { theme, question };
  return { html: `<section class="card aiout"><h2 class="h2s">相談文（${text.length.toLocaleString('ja-JP')}文字）</h2>
  <ol class="aisteps"><li>「コピーする」を押す</li><li>AIを開いて、入力欄に貼りつけて送る</li><li>返ってきた答えを全部コピーして、「答えを取り込む」に貼る</li></ol>
  <textarea class="aitext" id="aiPrompt" rows="12" readonly>${esc(text)}</textarea>
  <div class="btnrow"><button type="button" class="btn pri" data-act="aiCopy">${ico('text')}コピーする</button>
  <a class="btn" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">${ico('ext')}ChatGPT</a><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">${ico('ext')}Claude</a><a class="btn" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">${ico('ext')}Gemini</a>
  <a class="btn ghost" href="#ai/import">答えを取り込む →</a></div>
  <p class="hint">AIのサービスごとに、送った内容の扱い（学習に使うかなど）がちがいます。気になるときは、各サービスの設定を確かめてください。</p></section>` };
}
export function setThemeScopes(form, theme) {
  const th = THEMES[theme]; if (!th) return;
  for (const c of form.querySelectorAll('input[name=scope]')) c.checked = th[2].includes(c.value);
  form.querySelector('textarea[name=question]').placeholder = th[1] || '例：転職と留学、どちらを先にするか迷っています';
}

const OPN = { add: '追加', update: '変更', delete: '削除' };
const recName = r => r ? (r.title || r.name || r.text || r.summary || (r.age != null ? r.age + '歳の自分' : '') || '（名前なし）') : '';
function show(col, k, v) {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '（空）';
  const sp = SCHEMA[col].f[k] || [];
  if (sp[0] === 'e') return sp[1][v] || v;
  if (sp[0] === 'c') return (get('cats', v) || {}).name || v;
  if (sp[0] === 'cs') return v.map(id => (get('cats', id) || {}).name).join('、');
  if (sp[0] === 'r') return recName(get(sp[1], v));
  if (sp[0] === 'rs') return v.map(id => recName(get(sp[1], id))).join('、');
  if (sp[0] === 'items') return v.map(i => `${AS[i.aspect]}：${i.text}`).join(' ／ ');
  return String(v);
}
function itemCard(it) {
  const head = `<span class="badge ${it.op === 'delete' ? 'warn' : it.op === 'add' ? 'ok' : ''}">${OPN[it.op] || '？'}</span><span class="badge quiet">${esc(LBL[it.col] || it.col || '')}</span>`;
  if (it.ng) return `<li class="card aich ng"><div class="aich-h">${head}<b>${esc(it.data ? recName(it.data) : recName(it.col && SCHEMA[it.col] ? get(it.col, it.id) : null) || '')}</b></div><p class="note">${ico('close')}取り込めません：${esc(it.ng)}</p>${it.reason ? `<p class="aireason">${esc(it.reason)}</p>` : ''}</li>`;
  const cur = it.op !== 'add' ? get(it.col, it.id) : null;
  let body = '';
  if (it.op === 'delete') body = `<p class="note warn">「${esc(recName(cur))}」を消す案です。消したあとも、「データ管理・設定 → 戻す前にもどす」で戻せます。</p>`;
  else body = `<div class="cf-wrap"><table class="cf-t"><thead><tr><th scope="col">項目</th>${it.op === 'update' ? '<th scope="col">いま</th>' : ''}<th scope="col">AIの案</th></tr></thead><tbody>${Object.entries(it.data).map(([k, v]) => `<tr><th scope="row">${esc(FIELD_NAMES[k] || k)}</th>${it.op === 'update' ? `<td>${esc(show(it.col, k, cur[k]))}</td>` : ''}<td>${esc(show(it.col, k, v))}</td></tr>`).join('')}</tbody></table></div>`;
  return `<li class="card aich"><label class="aich-h"><input type="checkbox" data-aich="${it.i}"><span class="aich-t">${head}<b>${esc(recName(it.op === 'add' ? it.data : cur))}</b></span></label>
  ${it.reason ? `<p class="aireason">${ico('ai')}${esc(it.reason)}</p>` : ''}${body}${it.skipped && it.skipped.length ? `<p class="hint">アプリにない項目（${esc(it.skipped.join('・'))}）は入れません。</p>` : ''}</li>`;
}
function vImport() {
  const top = `<form class="card aiimp" data-form="aiImport"><label class="fld"><span>AIの答え（全部そのまま貼りつけ）</span><textarea name="answer" rows="8" placeholder="AIの答えをここに貼ります">${pending ? esc(pending.raw) : ''}</textarea></label>
  <div class="btnrow"><button type="submit" class="btn pri">読み取る</button>${pending ? '<button type="button" class="btn ghost" data-act="aiClear">やめる</button>' : ''}</div></form>`;
  if (!pending) return top + `<p class="muted">相談文の最後にお願いした形（JSON）で書かれた案を読み取ります。案がない答えでも、相談の記録には残せます。</p>`;
  const ok = pending.items.filter(x => !x.ng);
  return `${top}<section class="card aires"><h2 class="h2s">AIの答え</h2>${pending.advice ? `<div class="aiadvice">${esc(pending.advice)}</div>` : '<p class="muted">文章の答えはありませんでした。</p>'}</section>
  <section class="aireview"><h2 class="h2s">アプリへの反映の案（${pending.items.length}件）</h2>
  ${pending.items.length ? `<p class="note">反映したいものにだけ、チェックを入れてください。チェックしなかったものは変わりません。反映する前の状態は「戻す前にもどす」で取り消せます。</p>${ok.length > 1 ? `<div class="btnrow"><button type="button" class="btn sm ghost" data-act="aiAll" data-on="1">すべて選ぶ</button><button type="button" class="btn sm ghost" data-act="aiAll" data-on="">すべて外す</button></div>` : ''}<ul class="aichlist">${pending.items.map(itemCard).join('')}</ul>` : '<p class="muted">反映の案は入っていませんでした。</p>'}
  <label class="chk solo"><input type="checkbox" id="aiSave" checked><span>この相談を「相談の記録」に残す</span></label>
  <div class="btnrow"><button type="button" class="btn pri" data-act="aiApply">選んだものを反映する</button></div></section>`;
}
export function readAnswer(text) {
  text = String(text || '').trim(); if (!text) return '答えを貼りつけてください';
  const obj = extractJson(text);
  pending = { raw: text, advice: adviceOf(text).slice(0, 6000), items: obj ? review(obj) : [], theme: lastAsk ? lastAsk.theme : 'free', question: lastAsk ? lastAsk.question : '' };
  return null;
}
export const clearPending = () => { pending = null; };
/* 選んだ案を反映。戻り値は反映した件数 */
export function applyPicked(idxs, save) {
  if (!pending) return 0;
  let n = 0;
  for (const it of pending.items) {
    if (it.ng || !idxs.includes(it.i)) continue;
    if (it.op === 'add') { add(it.col, clone(it.data)); n++; }
    else if (it.op === 'update' && get(it.col, it.id)) { update(it.col, it.id, clone(it.data)); n++; }
    else if (it.op === 'delete' && get(it.col, it.id)) { remove(it.col, it.id); n++; }
  }
  if (save) add('consults', { date: today(), theme: pending.theme, question: pending.question, advice: pending.advice, proposed: pending.items.length, applied: n });
  pending = null;
  return n;
}
function vHistory() {
  const cs = [...list('consults')].sort((a, b) => b.c - a.c);
  if (!cs.length) return `<div class="empty">${scene('aurora', 'empty-art')}<h3>まだ相談の記録はありません</h3><p>AIの答えを取り込むときに「相談の記録に残す」を選ぶと、ここに並びます。</p><a class="btn pri" href="#ai/make">相談文をつくる</a></div>`;
  return `<div class="aihist">${cs.map(c => `<details class="card aih"><summary><span class="badge quiet">${esc((THEMES[c.theme] || THEMES.free)[0])}</span><b>${esc(c.question || (THEMES[c.theme] || THEMES.free)[0])}</b><small class="muted">${esc(c.date || fmtFull(c.c))}・案${c.proposed}件のうち${c.applied}件を反映</small></summary>
  <div class="aiadvice">${esc(c.advice || '（文章の答えはありません）')}</div><div class="btnrow"><button type="button" class="btn ghost sm danger" data-act="del" data-col="consults" data-id="${esc(c.id)}">${ico('trash')}この記録を消す</button></div></details>`).join('')}</div>`;
}
