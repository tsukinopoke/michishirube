/* 第5段階：書き出し（CSV・ZIP・印刷/PDF）と ZIP の読み込み（要件 14章） */
import { esc, today, yearAtAge, fmtFull } from './util.js';
import { S, list, get } from './store.js';
import { phLocal } from './db.js';
import { photoIds, VISION_ASPECTS, LIFE_KINDS, SPACE_KINDS, WISH_KINDS, WISH_ST, CLIP_TYPES, STATES, SHARE, GOAL_TYPES, GOAL_ST, PRIORITY, REL_TYPES, SKILL_KINDS, SKILL_ST, COST_TYPES, GAP_LV, CONFIDENCE, MUSE_KINDS, LOG_KINDS } from './model.js';
import { CUR_KINDS } from './analysis.js';
import { whenLabel, goalYear, nowAge } from './plan.js';
import { moneySummary, yen, dueYear, myPart } from './money.js';
import { ROWS } from './scenarios.js';
import { makeZip, readZip } from './zip.js';
import { ico, MARK } from './ui.js';

/* ===== CSV ===== */
const cell = v => { const s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const toCsv = rows => '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';   // 先頭の印（BOM）でExcelでも文字化けしない
const cat = id => (get('cats', id) || {}).name || '';
const cats = ids => (ids || []).map(cat).filter(Boolean).join('、');
const goalT = id => (get('goals', id) || {}).title || '';
const vT = id => { const v = get('visions', id); return v ? (v.title || (v.age != null ? v.age + '歳の自分' : (v.when || 'いつか') + 'の自分')) : ''; };
const spN = id => (get('spaces', id) || {}).name || '';
const asp = k => (VISION_ASPECTS.find(a => a[0] === k) || [])[1] || k;
const day = t => t ? fmtFull(t).slice(0, 10) : '';
const by = s => [...list(s)].sort((a, b) => a.c - b.c);
const common = r => [STATES[r.state] || '', SHARE[r.share] || '', (r.photos || []).length || '', day(r.c), day(r.u)];
const CH = ['考えの状態', '共有', '写真の枚数', '作った日', '更新した日'];

export function tables() {
  const T = [];
  const t = (key, label, head, rows) => T.push({ key, label, rows: [head, ...rows] });
  t('visions', '年齢別の理想像', ['年齢', '西暦', '時期', 'タイトル', 'ひとこと', ...VISION_ASPECTS.map(a => a[1]), ...CH],
    [...list('visions')].sort((a, b) => (a.age ?? 999) - (b.age ?? 999)).map(v => [v.age ?? '', yearAtAge(S.profile.birthYear, v.age) || '', v.when, v.title, v.summary, ...VISION_ASPECTS.map(([k]) => (v.items.find(i => i.aspect === k) || {}).text || ''), ...common(v)]));
  t('lifestyle', '暮らし・価値観', ['種類', 'タイトル', '本文', 'カテゴリー', ...CH], by('lifestyle').map(x => [LIFE_KINDS[x.kind], x.title, x.text, cats(x.cats), ...common(x)]));
  t('spaces', '住まい・インテリア', ['種類', '名前', 'どの家', '雰囲気', 'メモ', ...CH], by('spaces').map(x => [SPACE_KINDS[x.kind], x.name, spN(x.parent), x.style, x.notes, ...common(x)]));
  t('wishes', '欲しいもの', ['名前', '種類', '状態', '値段（円）', '置く場所', 'URL', 'メモ', ...CH], by('wishes').map(x => [x.name, WISH_KINDS[x.kind], WISH_ST[x.status], x.price || '', spN(x.spaceId), x.url, x.memo, ...common(x)]));
  t('clips', '保存したもの', ['種類', 'タイトル', 'URL', 'サイト', '文章', 'メモ', '理想像', '部屋', 'カテゴリー', ...CH], by('clips').map(x => [CLIP_TYPES[x.type], x.title, x.url, x.site, x.text, x.note, vT(x.visionId), spN(x.spaceId), cats(x.cats), ...common(x)]));
  t('muses', '憧れ', ['名前', '種類', '惹かれたところ', '取り入れたいところ', '反映したい時期', '必要なこと', '説明', 'URL', 'カテゴリー', ...CH], by('muses').map(x => [x.name, MUSE_KINDS[x.kind], x.attraction, x.adopt, x.ages, x.actions, x.desc, x.url, cats(x.cats), ...common(x)]));
  t('goals', '目標', ['目標', '状態', '種類', '時期', '西暦', '優先度', 'カテゴリー', '理想像', '進み具合（%）', '必要な費用（円）', 'かかり方', '準備できている額（円）', '自分の負担（%）', '実際に使った額（円）', '目的・理由', 'できた状態', '必要な知識・スキル', '必要な経験', 'まだ決まっていないこと', 'くわしい内容', 'メモ', ...CH],
    [...list('goals')].sort((a, b) => (goalYear(a) ?? 99999) - (goalYear(b) ?? 99999) || a.c - b.c).map(g => [g.title, GOAL_ST[g.status], GOAL_TYPES[g.type], whenLabel(g), goalYear(g) || '', PRIORITY[g.priority], cat(g.cat), vT(g.visionId), g.progress, g.cost || '', g.cost ? COST_TYPES[g.costType] : '', g.saved || '', g.myShare ?? 100, g.spent || '', g.why, g.ideal, g.skills, g.exp, g.unknowns, g.detail, g.notes, ...common(g)]));
  t('relations', '目標どうしのつながり', ['目標', 'つながり', '相手の目標', 'メモ'], by('relations').map(r => [goalT(r.from), (REL_TYPES[r.type] || [''])[0], goalT(r.to), r.note]));
  t('skills', '資格・スキル', ['名前', '種類', '状態', '何年までに', '優先度', '費用（円）', '進み具合（%）', '関係する目標', 'メモ', ...CH], by('skills').map(x => [x.name, SKILL_KINDS[x.kind], SKILL_ST[x.status], x.year || '', PRIORITY[x.priority], x.cost || '', x.progress, (x.goalIds || []).map(goalT).filter(Boolean).join('、'), x.notes, ...common(x)]));
  t('costs', '毎月・毎年かかるお金', ['名前', 'かかり方', '金額（円）', 'はじめの年', 'おわりの年', 'カテゴリー', '自分の負担（%）', 'メモ', ...CH], by('costs').map(x => [x.title, COST_TYPES[x.type], x.amount, x.startYear || '', x.endYear || '', cat(x.cat), x.myShare ?? 100, x.notes, ...common(x)]));
  t('current', 'いまの自分', ['見出し', '区分', '内容', 'たしかさ', 'そう思う理由', ...CH], by('current').map(x => [asp(x.aspect), CUR_KINDS[x.kind] || '', x.text, CONFIDENCE[x.confidence], x.basis, ...common(x)]));
  t('gaps', '理想と現状の判定', ['理想像', '見出し', '判定', '次の一歩'], by('gaps').map(x => [vT(x.visionId), asp(x.aspect), GAP_LV[x.level], x.next]));
  t('scenarios', 'シナリオ比較', ['シナリオ', '迷っていること', '分かれ道', '選択肢', ...ROWS.map(r => r[1]), '影響する目標', 'いま気になっている', '考えの状態'],
    by('scenarios').flatMap(s => (s.options || []).map(o => [s.title, s.question, s.basis, o.name, o.cost || '', o.work, o.home, o.when, o.pros, o.cons, o.impact, o.unknowns, (o.goalIds || []).map(goalT).filter(Boolean).join('、'), s.leaning === o.id ? '○' : '', STATES[s.state] || ''])));
  t('lifelog', '記録・振り返り', ['日付', '種類', 'タイトル', '感想・メモ', '関係する目標', '関係する理想像', '写真の枚数'], [...list('lifelog')].sort((a, b) => (a.date || '').localeCompare(b.date || '')).map(x => [x.date, LOG_KINDS[x.kind], x.title, x.text, goalT(x.goalId), vT(x.visionId), (x.photos || []).length || '']));
  return T;
}
export function csvOf(key) { const t = tables().find(x => x.key === key); return t ? { name: `みちしるべ_${t.label}_${today()}.csv`, text: toCsv(t.rows) } : null; }

/* ===== ZIP（データ・写真・CSVをまとめて） ===== */
const b64ToBytes = s => { const bin = atob(s); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
const bytesToB64 = a => { let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
export const DATA_IN_ZIP = 'michishirube-data.json';
const README = `みちしるべ の書き出し（${today()}）

・${DATA_IN_ZIP}：すべてのデータ。みちしるべの「データ管理・設定 → ファイルを読み込む」で、このZIPをそのまま読み込めます。
・写真：登録した写真（ファイル名は写真のID）。
・CSV：表計算ソフト（Excel・Numbers・Googleスプレッドシート）で開ける一覧。読み込みには使いません。
`;
export async function buildZip() {
  const files = [{ name: DATA_IN_ZIP, data: JSON.stringify({ app: 'michishirube', v: S.v, at: new Date().toISOString(), data: S }) }, { name: 'はじめに読んでね.txt', data: README }];
  let n = 0;
  for (const p of photoIds(S)) { const u = await phLocal(p); if (!u || !u.startsWith('data:')) continue; files.push({ name: `写真/${p}.jpg`, data: b64ToBytes(u.split(',')[1]) }); n++; }
  for (const t of tables()) if (t.rows.length > 1) files.push({ name: `CSV/${t.label}.csv`, data: toCsv(t.rows) });
  return { blob: makeZip(files), photos: n, missing: photoIds(S).length - n };
}
/* ZIPを読んで、JSONの読み込みと同じ形 { app, data, photos } にする */
export async function readExportZip(buf) {
  const fs = await readZip(buf);
  const key = Object.keys(fs).find(k => k.split('/').pop() === DATA_IN_ZIP);
  if (!key) throw new Error('ZIPの中に、みちしるべのデータ（' + DATA_IN_ZIP + '）が見つかりませんでした');
  let obj; try { obj = JSON.parse(new TextDecoder().decode(fs[key])); } catch (e) { throw new Error('ZIPの中のデータが読めませんでした'); }
  obj.photos = obj.photos || {};
  for (const [k, v] of Object.entries(fs)) { const m = k.match(/(?:^|\/)写真\/([^/]+)\.jpe?g$/i); if (m) obj.photos[m[1]] = 'data:image/jpeg;base64,' + bytesToB64(v); }
  return obj;
}
export function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* ===== 印刷・PDF（ブラウザの「印刷」→「PDFに保存」を使う。サーバーもお金もいらない） ===== */
export const PRINT_PARTS = [['statement', 'ひとこと'], ['visions', '年齢別の理想像'], ['goals', '目標（時期の順）'], ['money', 'お金の計画'], ['scenarios', 'シナリオ比較'], ['muses', '憧れ'], ['lifelog', '記録・振り返り']];
const sec = (k, h, inner) => inner ? `<section class="pr-sec" data-part="${k}"><h2>${h}</h2>${inner}</section>` : '';
export function vPrint() {
  const p = S.profile; const a = nowAge();
  const vs = [...list('visions')].filter(v => v.state !== 'past').sort((x, y) => (x.age ?? 999) - (y.age ?? 999));
  const gs = [...list('goals')].filter(g => g.status !== 'dropped').sort((x, y) => (goalYear(x) ?? 99999) - (goalYear(y) ?? 99999));
  const m = moneySummary();
  const visions = vs.map(v => `<article class="pr-item"><h3>${esc(vT(v.id))}${yearAtAge(p.birthYear, v.age) ? `<small>${yearAtAge(p.birthYear, v.age)}年</small>` : ''}</h3>${v.summary ? `<p>${esc(v.summary)}</p>` : ''}${v.items.length ? `<dl>${v.items.map(i => `<dt>${esc(asp(i.aspect))}</dt><dd>${esc(i.text)}</dd>`).join('')}</dl>` : ''}</article>`).join('');
  const goals = gs.length ? `<table class="pr-t"><thead><tr><th>時期</th><th>目標</th><th>状態</th><th>進み具合</th><th>費用</th></tr></thead><tbody>${gs.map(g => `<tr><td>${esc(whenLabel(g))}</td><td>${esc(g.title)}${g.unknowns ? `<small>未確定：${esc(g.unknowns)}</small>` : ''}</td><td>${esc(GOAL_ST[g.status])}</td><td>${g.progress || 0}%</td><td>${g.cost ? esc(yen(g.cost)) : ''}</td></tr>`).join('')}</tbody></table>` : '';
  const money = m.sg.length || m.monthlyRun ? `<p class="pr-kv"><span>必要な資金（自分の負担分）<b>${yen(m.target)}</b></span><span>準備できている<b>${yen(m.saved)}（${m.rate}%）</b></span><span>毎月の積立のめやす<b>${yen(m.monthlySave)}</b></span><span>毎月かかるお金<b>${yen(m.monthlyRun)}</b></span></p>
    ${m.sg.length ? `<table class="pr-t"><thead><tr><th>目標</th><th>いつまで</th><th>自分の負担</th><th>準備済み</th><th>毎月</th></tr></thead><tbody>${m.sg.map(x => `<tr><td>${esc(x.g.title)}</td><td>${dueYear(x.g) || '未定'}</td><td>${yen(myPart(x.g))}</td><td>${yen(x.saved)}</td><td>${x.monthly ? yen(x.monthly) : '—'}</td></tr>`).join('')}</tbody></table>` : ''}` : '';
  const scen = list('scenarios').filter(s => s.state !== 'past').map(s => `<article class="pr-item"><h3>${esc(s.title || s.question)}</h3>${s.question && s.title ? `<p>${esc(s.question)}</p>` : ''}<table class="pr-t"><thead><tr><th></th>${s.options.map(o => `<th>${esc(o.name)}${s.leaning === o.id ? '（いま気になっている）' : ''}</th>`).join('')}</tr></thead><tbody>${ROWS.map(([k, n]) => `<tr><th>${n}</th>${s.options.map(o => `<td>${k === 'cost' ? (o.cost ? yen(o.cost) : '') : esc(o[k] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></article>`).join('');
  const muses = list('muses').filter(x => x.state !== 'past').map(x => `<article class="pr-item"><h3>${esc(x.name)}<small>${esc(MUSE_KINDS[x.kind] || '')}</small></h3>${x.attraction ? `<p>惹かれたところ：${esc(x.attraction)}</p>` : ''}${x.adopt ? `<p>取り入れたいところ：${esc(x.adopt)}</p>` : ''}</article>`).join('');
  const logs = [...list('lifelog')].sort((x, y) => (y.date || '').localeCompare(x.date || '')).slice(0, 40).map(x => `<tr><td>${esc(x.date)}</td><td>${esc(LOG_KINDS[x.kind] || '')}</td><td>${esc(x.title)}${x.text ? `<small>${esc(x.text)}</small>` : ''}</td></tr>`).join('');
  const parts = { statement: p.statement ? `<p class="pr-lead">${esc(p.statement)}</p>` : '', visions, goals, money, scenarios: scen, muses, lifelog: logs ? `<table class="pr-t"><thead><tr><th>日付</th><th>種類</th><th>できごと</th></tr></thead><tbody>${logs}</tbody></table>` : '' };
  const avail = PRINT_PARTS.filter(([k]) => parts[k]);
  return `<div class="page prpage"><header class="phead no-print"><div><div class="kick">Print / PDF</div><h1>印刷・PDFにする</h1><p>入れたいものを選んで「印刷・PDF」を押します。PDFにするときは、印刷の画面で「PDFとして保存」（iPhoneは共有ボタン →「プリント」→ 2本指で広げて共有 → ファイルに保存）を選びます。</p></div></header>
  <div class="card prctl no-print"><div class="chipset">${avail.map(([k, n]) => `<label class="chk"><input type="checkbox" data-prpart="${k}" checked><span>${n}</span></label>`).join('')}</div>
  <div class="btnrow"><button type="button" class="btn pri" data-act="print">${ico('download')}印刷・PDF</button><a class="btn ghost" href="#settings">もどる</a></div></div>
  ${avail.length ? `<div class="prdoc"><header class="pr-head">${MARK}<div><b>みちしるべ</b><small>${today()} 作成${a != null ? `　｜　いま${a}歳` : ''}</small></div></header>
  ${sec('statement', '理想の人生をひとことで', parts.statement)}${sec('visions', '年齢別の理想像', parts.visions)}${sec('goals', '目標（時期の順）', parts.goals)}${sec('money', 'お金の計画', parts.money)}${sec('scenarios', 'シナリオ比較', parts.scenarios)}${sec('muses', '憧れ', parts.muses)}${sec('lifelog', '記録・振り返り（新しい順・40件まで）', parts.lifelog)}</div>`
    : '<p class="muted">まだ印刷できる内容がありません。</p>'}</div>`;
}
