/* 第4段階：憧れの人物・対象（要件 4-4）。「どこに惹かれたか」「何を取り入れたいか」を残す */
import { esc, safeUrl, hostOf } from './util.js';
import { list, get, add, update } from './store.js';
import { MUSE_KINDS } from './model.js';
import { ico, phImg, scene, openSheet } from './ui.js';
import { sheetHead, input, area, select, catChips, stateShare, photoField, actions, histNote } from './forms.js';

const catName = id => (get('cats', id) || {}).name || '';
const btn = `<button type="button" class="btn pri" data-act="new" data-col="muses">${ico('plus', 2)}憧れを追加</button>`;

export function vMuses() {
  const ms = list('muses').sort((a, b) => b.u - a.u);
  if (!ms.length) return `<div class="empty">${scene('aurora', 'empty-art')}<h3>憧れの人・もの</h3><p>すてきだと思った人、映画の登場人物、街で見かけた人、部屋や建物。「どこに惹かれたか」「自分に取り入れたいところ」を分けて残せます。</p>${btn}</div>`;
  return `<div class="bar-row"><p class="muted">${ms.length}件</p>${btn}</div>
  <div class="mugrid">${ms.map(m => `<button type="button" class="card mucard" data-act="edit" data-col="muses" data-id="${esc(m.id)}">
    <div class="mucard-ph">${m.photos[0] ? phImg(m.photos[0], '') : scene('window')}</div>
    <div class="mucard-b"><span class="badge quiet">${esc(MUSE_KINDS[m.kind] || '')}</span><h3>${esc(m.name || '（名前なし）')}</h3>
    ${m.attraction ? `<p><b>惹かれたところ</b>${esc(m.attraction)}</p>` : ''}${m.adopt ? `<p><b>取り入れたいところ</b>${esc(m.adopt)}</p>` : ''}
    <div class="meta">${m.ages ? `<span class="badge">${esc(m.ages)}</span>` : ''}${m.cats.map(c => `<span class="badge quiet">${esc(catName(c))}</span>`).join('')}${m.state === 'past' ? '<span class="badge quiet">過去の考え</span>' : ''}</div></div></button>`).join('')}</div>`;
}
function fMuse(m = {}) {
  const u = safeUrl(m.url);
  return `<form data-form="muses" data-id="${esc(m.id || '')}">${sheetHead(m.id ? '直す' : '憧れを追加', '書けるところだけで大丈夫です')}
  ${input('name', '名前・呼び方', m.name, { ph: '例：あの映画の主人公、駅前のカフェの店主' })}
  ${select('kind', '種類', MUSE_KINDS, m.kind || 'real')}
  ${photoField(m.photos || [])}
  ${input('url', '参考URL', m.url, { type: 'url', ph: 'https://', opt: true })}${u ? `<p class="hint"><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ico('ext')}${esc(hostOf(u))} を開く</a></p>` : ''}
  ${area('desc', 'どんな人・もの？', m.desc, { rows: 2, opt: true })}
  ${area('attraction', '惹かれたところ', m.attraction, { rows: 2, opt: true, ph: '例：落ち着いた話し方、持ち物が少ないところ' })}
  ${area('adopt', '自分に取り入れたいところ', m.adopt, { rows: 2, opt: true, ph: '例：朝の過ごし方をまねしてみる' })}
  ${input('ages', 'いつの自分に反映したい？', m.ages, { ph: '例：30代、40歳ごろ', opt: true })}
  ${area('actions', 'そのために必要なこと', m.actions, { rows: 2, opt: true })}
  ${catChips(m.cats || [])}
  ${stateShare({ state: m.state || 'current', share: m.share || 'private' })}${histNote(m)}${actions(m, 'muses')}</form>`;
}
export function openMuse(id) { const m = id ? get('muses', id) : null; if (id && !m) return; openSheet(fMuse(m || {}), '憧れ'); }
export function saveMuse(form) {
  const fd = new FormData(form); const g = k => (fd.get(k) ?? '').toString().trim();
  let photos = []; try { photos = JSON.parse(fd.get('photos') || '[]'); } catch (e) { }
  const r = { name: g('name'), kind: g('kind') || 'real', url: g('url'), desc: g('desc'), attraction: g('attraction'), adopt: g('adopt'), ages: g('ages'), actions: g('actions'), cats: fd.getAll('cats'), photos, state: g('state') || 'current', share: g('share') || 'private' };
  if (!r.name && !r.photos.length) return '名前か写真を入れてください';
  if (r.url && !safeUrl(r.url)) return 'URLは https:// から始まる形で入れてください';
  const id = form.dataset.id; if (id) update('muses', id, r); else add('muses', r);
  return null;
}
