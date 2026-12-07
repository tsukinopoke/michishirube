/* 第5段階：同期の食いちがい（要件 13章）
   2つの端末で、前の同期のあとに同じ記録を両方とも書き直したとき、
   これまでどおり「新しいほうを残す」で合体したうえで、残らなかったほうをこの端末に取っておき、
   あとから見比べて「もう一方にする」を選べるようにする（自動では何も消さない） */
import { esc, clone, fmtFull, now } from './util.js';
import { S, get, update, restore, remove, setProfile } from './store.js';
import { kvGet, kvSet } from './db.js';
import { COLS, STATES, GOAL_ST, VISION_ASPECTS } from './model.js';
import { ico } from './ui.js';
import { FIELD_NAMES } from './forms.js';
import { LABEL } from './ideal.js';

const SKIP_COLS = new Set(['boards']);
const NOCMP = new Set(['u', 'c', 'hist']);
const body = r => { const o = {}; for (const k of Object.keys(r || {}).sort()) if (!NOCMP.has(k)) o[k] = r[k]; return JSON.stringify(o); };
const live = (d, r) => r && !((d.deleted || {})[r.id] >= (r.u || 0));

/* 前の同期のときの「各記録の u」 */
export function baseOf(d) {
  const b = { __profile: (d.profile || {}).u || 0 };
  for (const col of COLS) if (!SKIP_COLS.has(col)) for (const r of d[col] || []) if (r && r.id) b[r.id] = r.u || 0;
  return b;
}
/* 食いちがいを探す（合体の前に呼ぶ）。base がなければ（はじめての同期）探さない */
export function detect(local, remote, base) {
  const out = [];
  if (!base || !remote) return out;
  for (const col of COLS) {
    if (SKIP_COLS.has(col)) continue;
    const lm = {}, rm = {};
    for (const r of local[col] || []) if (r && r.id) lm[r.id] = r;
    for (const r of remote[col] || []) if (r && r.id) rm[r.id] = r;
    for (const id of new Set([...Object.keys(lm), ...Object.keys(rm)])) {
      const b = base[id]; if (b == null) continue;
      const l = live(local, lm[id]) ? lm[id] : null, r = live(remote, rm[id]) ? rm[id] : null;
      const ld = (local.deleted || {})[id] || 0, rd = (remote.deleted || {})[id] || 0;
      if (l && r) { if (l.u > b && r.u > b && body(l) !== body(r)) out.push({ col, id, l: clone(l), r: clone(r) }); }
      else if (l && !r && rd > b && l.u > b) out.push({ col, id, l: clone(l), r: null });
      else if (r && !l && ld > b && r.u > b) out.push({ col, id, l: null, r: clone(r) });
    }
  }
  const lp = local.profile || {}, rp = remote.profile || {}, bp = base.__profile;
  if (bp != null && lp.u > bp && rp.u > bp && body(lp) !== body(rp)) out.push({ col: 'profile', id: 'profile', l: clone(lp), r: clone(rp) });
  return out;
}
/* 合体のあと：どちらが残ったかを見て、残らなかったほうを記録する */
export function settle(found) {
  return found.map(c => {
    const cur = c.col === 'profile' ? S.profile : get(c.col, c.id);
    const alive = !!cur && !(S.deleted[c.id] >= (cur.u || 0));
    const o = { key: c.col + ':' + c.id + ':' + now(), col: c.col, id: c.id, at: now() };
    if (c.l && c.r) {
      o.kind = 'edit'; o.keptSide = cur && cur.u === c.l.u && body(cur) === body(c.l) ? 'here' : 'there';
      o.keep = o.keptSide === 'here' ? c.l : c.r; o.other = o.keptSide === 'here' ? c.r : c.l;
      /* 残らなかったほうの内容を、残ったほうの変更の記録に入れておく（消さない） */
      if (cur && Array.isArray(cur.hist)) {
        const f = {}; for (const [k, v] of Object.entries(o.other)) if (!NOCMP.has(k) && k !== 'id' && JSON.stringify(cur[k] ?? null) !== JSON.stringify(v ?? null)) f[k] = clone(v);
        if (Object.keys(f).length) { cur.hist.unshift({ at: o.other.u || now(), f, sync: 1 }); cur.hist.length = Math.min(cur.hist.length, 30); }
      }
    } else {
      const editedHere = !!c.l, rec = c.l || c.r;
      o.kind = alive ? 'kept' : 'gone'; o.keptSide = alive === editedHere ? 'here' : 'there';
      o.keep = alive ? rec : null; o.other = alive ? null : rec;
    }
    return o;
  });
}

/* この端末に取っておく一覧（同期はしない） */
export let CONFLICTS = [];
export async function loadConflicts() { CONFLICTS = (await kvGet('conflicts')) || []; }
export async function addConflicts(list) {
  if (!list.length) return;
  const keys = new Set(list.map(c => c.col + ':' + c.id));
  CONFLICTS = [...list, ...CONFLICTS.filter(c => !keys.has(c.col + ':' + c.id))].slice(0, 50);
  await kvSet('conflicts', CONFLICTS);
}
async function drop(key) { CONFLICTS = CONFLICTS.filter(c => c.key !== key); await kvSet('conflicts', CONFLICTS); }

/* 「もう一方にする」：変更として入れるので、いまの内容は変更の記録に残る */
export async function useOther(key) {
  const c = CONFLICTS.find(x => x.key === key); if (!c) return false;
  if (c.kind === 'edit') {
    const ch = {}; for (const [k, v] of Object.entries(c.other)) if (!['id', 'c', 'u', 'hist'].includes(k)) ch[k] = v;
    if (c.col === 'profile') setProfile(ch); else if (get(c.col, c.id)) update(c.col, c.id, ch); else restore(c.col, clone(c.other));
  } else if (c.kind === 'gone') { if (!get(c.col, c.id)) restore(c.col, clone(c.other)); }
  else if (c.kind === 'kept') { if (get(c.col, c.id)) remove(c.col, c.id); }
  await drop(key); return true;
}
export async function keepNow(key) { await drop(key); }

/* ===== 画面 ===== */
const LBL = { ...LABEL, profile: 'プロフィール・ひとこと', relations: '目標どうしのつながり', gaps: '理想と現状の判定', cats: '人生カテゴリー' };
const side = s => s === 'here' ? 'この端末' : '別の端末';
const nameOf = r => r ? (r.title || r.name || r.statement || r.text || (r.age != null ? r.age + '歳の自分' : '') || r.when || '（名前なし）') : '';
function fmt(k, v) {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '（空）';
  if (k === 'state') return STATES[v] || v;
  if (k === 'status') return GOAL_ST[v] || v;
  if (k === 'items' && Array.isArray(v)) return v.map(i => `${(VISION_ASPECTS.find(a => a[0] === i.aspect) || [])[1] || i.aspect}：${i.text}`).join(' ／ ');
  if (k === 'options' && Array.isArray(v)) return v.map(o => o.name || '（名前なし）').join('・');
  if (k === 'photos' && Array.isArray(v)) return v.length + '枚';
  if (Array.isArray(v)) return v.map(x => typeof x === 'object' ? (x.name || x.title || x.text || '…') : ((get('goals', x) || get('cats', x) || {}).title || (get('cats', x) || {}).name || x)).join('、');
  if (typeof v === 'object') return '（くわしい内容あり）';
  const s = String(v); return s.length > 120 ? s.slice(0, 120) + '…' : s;
}
function diffRows(a, b) {
  const ks = [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].filter(k => !['id', 'c', 'u', 'hist', 'dismissed'].includes(k) && JSON.stringify((a || {})[k] ?? null) !== JSON.stringify((b || {})[k] ?? null));
  return ks.map(k => `<tr><th scope="row">${esc(FIELD_NAMES[k] || ({ statement: 'ひとこと', birthYear: '生まれた年', birthMonth: '生まれた月', heroPhoto: 'ホームの写真' })[k] || k)}</th><td>${esc(fmt(k, (a || {})[k]))}</td><td>${esc(fmt(k, (b || {})[k]))}</td></tr>`).join('');
}
function card(c) {
  const title = nameOf(c.keep || c.other);
  const head = `<div class="cf-h"><span class="badge quiet">${esc(LBL[c.col] || c.col)}</span><b>${esc(title)}</b><small class="muted">${fmtFull(c.at)}の同期</small></div>`;
  if (c.kind === 'edit') return `<li class="card cf">${head}
    <p class="note">2つの端末で同じものを書き直していました。新しいほう（${side(c.keptSide)}）を残しています。</p>
    <div class="cf-wrap"><table class="cf-t"><thead><tr><th scope="col">項目</th><th scope="col">いま残っている（${side(c.keptSide)}）</th><th scope="col">もう一方（${side(c.keptSide === 'here' ? 'there' : 'here')}）</th></tr></thead><tbody>${diffRows(c.keep, c.other) || '<tr><td colspan="3">ちがいは見つかりませんでした</td></tr>'}</tbody></table></div>
    <div class="btnrow"><button type="button" class="btn pri" data-act="cfKeep" data-key="${esc(c.key)}">いまのままでよい</button><button type="button" class="btn" data-act="cfOther" data-key="${esc(c.key)}">もう一方にする</button></div></li>`;
  if (c.kind === 'gone') return `<li class="card cf">${head}
    <p class="note">${side(c.keptSide === 'here' ? 'there' : 'here')}で書き直したあとに、${side(c.keptSide)}で消されていました。いまは消えています。</p>
    <div class="btnrow"><button type="button" class="btn pri" data-act="cfKeep" data-key="${esc(c.key)}">消えたままでよい</button><button type="button" class="btn" data-act="cfOther" data-key="${esc(c.key)}">書き直した内容で戻す</button></div></li>`;
  return `<li class="card cf">${head}
    <p class="note">${side(c.keptSide === 'here' ? 'there' : 'here')}で消されましたが、${side(c.keptSide)}でそのあと書き直していたので、残しています。</p>
    <div class="btnrow"><button type="button" class="btn pri" data-act="cfKeep" data-key="${esc(c.key)}">残しておく</button><button type="button" class="btn ghost danger" data-act="cfOther" data-key="${esc(c.key)}">${ico('trash')}消す</button></div></li>`;
}
export function vConflicts() {
  if (!CONFLICTS.length) return '';
  return `<section class="card set cfset" id="conflicts" aria-labelledby="s-cf"><h2 id="s-cf">${ico('cloud')}同期で食いちがったもの（${CONFLICTS.length}件）</h2>
  <p class="note">べつべつの端末で同じものを変えていたときに、ここに出ます。自動では「新しいほう」を残しています。選ばなかった内容も、変更の記録に残しておきます。</p>
  <ul class="cflist">${CONFLICTS.map(card).join('')}</ul></section>`;
}
