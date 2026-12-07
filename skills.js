/* 第3段階：資格・スキル・経験の計画（要件 9章）。同じ資格を複数の目標で共有できる（goalIds） */
import { esc, num, curY } from './util.js';
import { list, get, add, update } from './store.js';
import { SKILL_KINDS, SKILL_ST, PRIORITY } from './model.js';
import { ico, scene, openSheet } from './ui.js';
import { sheetHead, input, area, select, seg, actions, histNote, stateShare } from './forms.js';

const sorted = xs => [...xs].sort((a, b) => (a.status === 'done') - (b.status === 'done') || (a.year ?? 9999) - (b.year ?? 9999) || a.c - b.c);
export function vSkills() {
  const ss = list('skills');
  const btn = `<button type="button" class="btn pri" data-act="new" data-col="skills">${ico('plus', 2)}資格・スキルを追加</button>`;
  if (!ss.length) return `<div class="empty">${scene('desk', 'empty-art')}<h3>身につけたいこと・経験したいこと</h3><p>取りたい資格、学びたい言語、経験したい仕事、行ってみたい場所。いくつもの目標に関係するものは、1回登録して目標をまとめて選べます。</p>${btn}</div>`;
  const groups = Object.entries(SKILL_KINDS).map(([k, n]) => [k, n, sorted(ss.filter(s => s.kind === k))]).filter(g => g[2].length);
  const yen = n => '¥' + Math.round(+n || 0).toLocaleString('ja-JP');
  return `<div class="bar-row"><p class="muted">${ss.length}件・身についた ${ss.filter(s => s.status === 'done').length}件</p>${btn}</div>
  ${groups.map(([k, n, xs]) => `<section class="grp"><h2 class="h2s">${esc(n)}</h2><div class="glist">${xs.map(s => { const gs = s.goalIds.map(id => get('goals', id)).filter(Boolean);
    return `<button type="button" class="card gcard skcard ${s.status === 'done' ? 'dim' : ''}" data-act="edit" data-col="skills" data-id="${esc(s.id)}"><div class="gcard-when">${s.year ? `${s.year}年までに` : '<span class="muted">時期は未定</span>'}</div><div class="gcard-b"><h3>${esc(s.name)}</h3>
    <div class="meta"><span class="badge ${s.status === 'done' ? 'ok' : s.status === 'hold' ? 'dash' : ''}">${esc(SKILL_ST[s.status])}</span>${s.priority === 'high' ? '<span class="badge warn">優先度 高</span>' : ''}${s.cost ? `<span class="badge quiet">${yen(s.cost)}</span>` : ''}${gs.map(g => `<span class="badge quiet">${ico('plan')}${esc(g.title)}</span>`).join('')}</div>
    ${s.status !== 'done' ? `<div class="gprog"><div class="bar"><i style="width:${+s.progress || 0}%"></i></div><span>${+s.progress || 0}%</span></div>` : ''}</div></button>`; }).join('')}</div></section>`).join('')}`;
}
function fSkill(s = {}) {
  const goals = list('goals').filter(g => g.status !== 'dropped');
  const sel = s.goalIds || [];
  return `<form data-form="skills" data-id="${esc(s.id || '')}">${sheetHead(s.id ? '直す' : '資格・スキルを追加', 'いくつもの目標に関係するときは、目標をまとめて選べます')}
  ${input('name', '名前', s.name, { ph: '例：TOEIC 800点、簿記2級、北欧に行く' })}
  ${select('kind', '種類', SKILL_KINDS, s.kind || 'cert')}
  ${seg('status', '状態', SKILL_ST, s.status || 'want')}
  <div class="g2">${input('year', '何年までに', s.year ?? '', { type: 'number', attrs: 'inputmode="numeric"', ph: '例：' + (curY() + 1), opt: true })}${select('priority', '優先度', PRIORITY, s.priority || 'mid')}</div>
  <div class="g2">${input('cost', 'かかる費用（円）', s.cost || '', { attrs: 'inputmode="numeric"', opt: true })}<label class="fld"><span>進み具合 <output>${+s.progress || 0}%</output></span><input type="range" name="progress" min="0" max="100" step="5" value="${+s.progress || 0}" oninput="this.previousElementSibling.querySelector('output').textContent=this.value+'%'"></label></div>
  ${goals.length ? `<fieldset class="fld"><legend>関係する目標 <em>なくてもOK</em></legend><div class="chipset">${goals.map(g => `<label class="chk"><input type="checkbox" name="goalIds" value="${esc(g.id)}" ${sel.includes(g.id) ? 'checked' : ''}><span>${esc(g.title)}</span></label>`).join('')}</div></fieldset>` : ''}
  ${area('notes', 'メモ（勉強のしかた・試験日など）', s.notes, { rows: 2, opt: true })}
  ${stateShare({ state: s.state || 'current', share: s.share || 'private' }, false)}${histNote(s)}${actions(s, 'skills')}</form>`;
}
export function openSkill(id) { const s = id ? get('skills', id) : null; if (id && !s) return; openSheet(fSkill(s || {}), '資格・スキル'); }
export function saveSkill(form) {
  const fd = new FormData(form); const g = k => (fd.get(k) ?? '').toString().trim();
  const r = { name: g('name'), kind: g('kind') || 'cert', status: g('status') || 'want', year: g('year') === '' ? null : Math.round(num(g('year'))), priority: g('priority') || 'mid', cost: num(g('cost')), progress: Math.max(0, Math.min(100, num(g('progress')))), goalIds: fd.getAll('goalIds'), notes: g('notes'), share: g('share') || 'private' };
  if (!r.name) return '名前を入れてください';
  if (r.status === 'done') r.progress = 100;
  const id = form.dataset.id; if (id) update('skills', id, r); else add('skills', r);
  return null;
}
/* 目標の画面に出す「この目標に関係する資格・スキル」 */
export function skillsOfGoal(gid) { return list('skills').filter(s => s.goalIds.includes(gid)); }
