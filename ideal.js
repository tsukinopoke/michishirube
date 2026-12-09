/* 理想を描く：年齢別の理想像／暮らし・価値観／住まい・インテリア／欲しいもの／保存したもの／イメージボード */
import { esc, curY, num, safeUrl, hostOf, snsOf, yearAtAge } from './util.js';
import { S, list, get, add, update, boardToggle } from './store.js';
import { VISION_ASPECTS, LIFE_KINDS, SPACE_KINDS, WISH_KINDS, WISH_ST, CLIP_TYPES, STATES } from './model.js';
import { ico, phImg, scene, ageScene, openSheet } from './ui.js';
import { vMuses } from './muses.js';
import { sheetHead, input, area, select, seg, catChips, stateShare, photoField, actions, histNote } from './forms.js';

export const TABS = [
  ['visions', '年齢別の理想像'], ['life', '暮らし・価値観'], ['spaces', '住まい・インテリア'],
  ['wishes', '欲しいもの'], ['muses', '憧れ'], ['clips', '保存したもの'], ['board', 'イメージボード']
];
const COL_OF = { visions: 'visions', life: 'lifestyle', spaces: 'spaces', wishes: 'wishes', clips: 'clips' };
const catName = id => (get('cats', id) || {}).name || '';
const ageLabel = v => v.age != null ? `${v.age}歳` : (v.when || 'いつか');
const sortVisions = a => [...a].sort((x, y) => (x.age ?? 999) - (y.age ?? 999) || x.c - y.c);
const thumb = (r, k = 'empty', cls = '') => r.photos && r.photos[0] ? phImg(r.photos[0], '', cls) : scene(k, cls);

export function vIdeal(sub) {
  const t = TABS.find(x => x[0] === sub) ? sub : 'visions';
  const tabs = `<nav class="tabs" aria-label="理想を描くの中の切り替え">${TABS.map(([k, n]) => `<a href="#ideal/${k}" class="tab ${k === t ? 'on' : ''}" ${k === t ? 'aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
  const body = { visions: vVisions, life: vLife, spaces: vSpaces, wishes: vWishes, clips: vClips, muses: vMuses, board: vBoard }[t]();
  return `<div class="page"><header class="phead"><div><div class="kick">Ideal life</div><h1>理想を描く</h1><p>決まっていないことは、決まっていないまま置いておけます。</p></div></header>${tabs}${body}</div>`;
}
const addBtn = (col, label) => `<button type="button" class="btn pri" data-act="new" data-col="${col}">${ico('plus', 2)}${label}</button>`;
const emptyBox = (k, title, text, btn) => `<div class="empty">${scene(k, 'empty-art')}<h3>${esc(title)}</h3><p>${esc(text)}</p>${btn}</div>`;
const stateBadge = s => s && s !== 'current' ? `<span class="badge ${s === 'undecided' ? 'dash' : 'quiet'}">${esc(STATES[s])}</span>` : '';

/* ===== 年齢別の理想像 ===== */
function vVisions() {
  const vs = sortVisions(list('visions'));
  if (!vs.length) return emptyBox('sprout', 'まだ理想像がありません', '30歳、40歳、60歳…と、なりたい自分を年齢ごとに描いていきます。1つだけ、ひとことだけでも大丈夫です。', addBtn('visions', '理想像を描く'));
  const by = S.profile.birthYear;
  return `<div class="bar-row"><p class="muted">${vs.length}件　｜　年齢が近い順</p>${addBtn('visions', '理想像を描く')}</div>
  <div class="vgrid">${vs.map(v => {
    const filled = (v.items || []).filter(i => i.text).length; const y = yearAtAge(by, v.age);
    return `<button type="button" class="card vcard" data-act="edit" data-col="visions" data-id="${esc(v.id)}">
      <div class="vcard-ph">${thumb(v, ageScene(v.age))}</div>
      <div class="vcard-b"><div class="vage"><span class="num-d">${v.age != null ? v.age : '—'}</span>${v.age != null ? '<small>歳</small>' : `<small>${esc(v.when || 'いつか')}</small>`}${y ? `<small class="muted">　${y}年</small>` : ''}</div>
      <h3>${esc(v.title || ageLabel(v) + 'の自分')}</h3>${v.summary ? `<p>${esc(v.summary)}</p>` : ''}
      <div class="meta">${filled ? `<span class="badge">${filled}項目</span>` : ''}${stateBadge(v.state)}${v.share === 'partner' ? '<span class="badge quiet">共有</span>' : ''}</div></div></button>`;
  }).join('')}</div>`;
}
function fVision(v = {}) {
  const items = v.items || [];
  const val = k => (items.find(i => i.aspect === k) || {}).text || '';
  const filled = VISION_ASPECTS.filter(([k]) => val(k));
  return `<form data-form="visions" data-id="${esc(v.id || '')}">${sheetHead(v.id ? '理想像を直す' : '理想像を描く', '年齢を空けておくと「いつか」の理想像になります')}
  <div class="g2">${input('age', '何歳の自分？', v.age ?? '', { type: 'number', attrs: 'min="0" max="120" inputmode="numeric"', ph: '例：40', opt: true })}${input('when', '年齢のかわりの時期', v.when, { ph: '例：結婚後、子どもが巣立ったら', opt: true })}</div>
  ${input('title', 'タイトル', v.title, { ph: '例：好きな仕事で働く40歳', opt: true })}
  ${area('summary', 'ひとことで言うと', v.summary, { ph: '例：好きなものに囲まれて、穏やかに働いている', opt: true })}
  <details class="more-f" ${v.id ? 'open' : ''}><summary>＋ もっと書く（見出しごとのくわしい内容・写真）</summary>
  <fieldset class="fld"><legend>くわしく（書けるところだけ）</legend>
  ${VISION_ASPECTS.map(([k, n]) => `<details class="asp" ${val(k) ? 'open' : ''}><summary>${esc(n)}${val(k) ? '<i aria-hidden="true"></i>' : ''}</summary><textarea name="asp_${k}" rows="2" aria-label="${esc(n)}">${esc(val(k))}</textarea></details>`).join('')}
  <p class="hint">${filled.length ? filled.length + '項目書いてあります。' : ''}項目は設定から増やせるようにする予定です。</p></fieldset>
  ${photoField(v.photos)}${stateShare(MKD(v))}</details>${histNote(v)}${actions(v, 'visions')}</form>`;
}
const MKD = r => ({ state: r.state || 'current', share: r.share || 'private' });

/* ===== 暮らし・価値観 ===== */
function vLife() {
  const ls = list('lifestyle').sort((a, b) => b.u - a.u);
  if (!ls.length) return emptyBox('window', '理想の暮らしを書いてみる', '住みたい場所、過ごしたい一日、大切にしたいこと。思いついた順に、ばらばらに置いて大丈夫です。', addBtn('lifestyle', '書く'));
  const groups = Object.entries(LIFE_KINDS).map(([k, n]) => [k, n, ls.filter(x => x.kind === k)]).filter(g => g[2].length);
  return `<div class="bar-row"><p class="muted">${ls.length}件</p>${addBtn('lifestyle', '書く')}</div>
  ${groups.map(([k, n, xs]) => `<section class="grp"><h2 class="h2s">${esc(n)}</h2><div class="lgrid">${xs.map(x => `<button type="button" class="card lcard" data-act="edit" data-col="lifestyle" data-id="${esc(x.id)}">${x.photos[0] ? `<div class="lcard-ph">${phImg(x.photos[0])}</div>` : ''}<div class="lcard-b"><h3>${esc(x.title || '（タイトルなし）')}</h3>${x.text ? `<p>${esc(x.text)}</p>` : ''}<div class="meta">${x.cats.map(c => `<span class="badge quiet">${esc(catName(c))}</span>`).join('')}${stateBadge(x.state)}</div></div></button>`).join('')}</div></section>`).join('')}`;
}
function fLife(x = {}) {
  return `<form data-form="lifestyle" data-id="${esc(x.id || '')}">${sheetHead(x.id ? '直す' : '理想の暮らし・価値観を書く')}
  ${seg('kind', '種類', LIFE_KINDS, x.kind || 'life')}
  ${input('title', 'タイトル', x.title, { ph: '例：海の近くで、朝に散歩する暮らし' })}
  ${area('text', 'くわしく', x.text, { rows: 4, opt: true })}
  ${catChips(x.cats || [])}${photoField(x.photos)}${stateShare(MKD(x))}${histNote(x)}${actions(x, 'lifestyle')}</form>`;
}

/* ===== 住まい・インテリア ===== */
function vSpaces() {
  const sp = list('spaces').sort((a, b) => (a.kind === 'home' ? -1 : 1) - (b.kind === 'home' ? -1 : 1) || a.c - b.c);
  if (!sp.length) return emptyBox('house', '理想の住まいを描く', '「家全体」の雰囲気と、リビング・寝室など部屋ごとのイメージを分けて残せます。欲しい家具も部屋にひもづけられます。', addBtn('spaces', '家・部屋を追加'));
  const ws = list('wishes');
  return `<div class="bar-row"><p class="muted">${sp.length}か所</p>${addBtn('spaces', '家・部屋を追加')}</div>
  <div class="sgrid">${sp.map(s => { const n = ws.filter(w => w.spaceId === s.id).length; const par = s.parent ? get('spaces', s.parent) : null;
    return `<button type="button" class="card scard" data-act="edit" data-col="spaces" data-id="${esc(s.id)}"><div class="scard-ph">${thumb(s, s.kind === 'home' ? 'house' : 'window')}</div><div class="scard-b"><span class="badge quiet">${esc(SPACE_KINDS[s.kind])}${par ? '・' + esc(par.name) : ''}</span><h3>${esc(s.name || '（名前なし）')}</h3>${s.style ? `<p>${esc(s.style)}</p>` : ''}${n ? `<p class="muted">欲しいもの ${n}件</p>` : ''}</div></button>`; }).join('')}</div>`;
}
function fSpace(s = {}) {
  const homes = Object.fromEntries(list('spaces').filter(x => x.kind === 'home' && x.id !== s.id).map(x => [x.id, x.name || '（名前なし）']));
  return `<form data-form="spaces" data-id="${esc(s.id || '')}">${sheetHead(s.id ? '直す' : '家・部屋を追加')}
  ${seg('kind', '種類', SPACE_KINDS, s.kind || 'room')}
  ${input('name', '名前', s.name, { ph: '例：リビング、寝室、理想の家' })}
  ${Object.keys(homes).length ? select('parent', 'どの家の部屋？', homes, s.parent, { none: '指定しない', opt: true }) : ''}
  ${input('style', '雰囲気（ことば）', s.style, { ph: '例：白と木、北欧、静か、植物が多い', opt: true })}
  ${area('notes', 'メモ', s.notes, { opt: true })}
  ${photoField(s.photos)}${stateShare(MKD(s), false)}${histNote(s)}${actions(s, 'spaces')}</form>`;
}

/* ===== 欲しいもの ===== */
function vWishes() {
  const ws = list('wishes').sort((a, b) => (a.status === 'dropped') - (b.status === 'dropped') || b.u - a.u);
  if (!ws.length) return emptyBox('desk', '欲しいものリスト', '家具・家電・雑貨など。値段やお店のURLも残せます。あとで「お金の計画」につなげます。', addBtn('wishes', '欲しいものを追加'));
  const total = ws.filter(w => ['want', 'thinking'].includes(w.status)).reduce((s, w) => s + (+w.price || 0), 0);
  return `<div class="bar-row"><p class="muted">${ws.length}件　｜　欲しい・検討中の合計 <b class="num-s">¥${total.toLocaleString('ja-JP')}</b></p>${addBtn('wishes', '追加')}</div>
  <div class="wlistx">${ws.map(w => { const sp = w.spaceId ? get('spaces', w.spaceId) : null; const u = safeUrl(w.url);
    return `<div class="card wrow ${w.status === 'dropped' ? 'dim' : ''}"><button type="button" class="wrow-main" data-act="edit" data-col="wishes" data-id="${esc(w.id)}"><div class="wrow-ph">${thumb(w, 'desk')}</div><div><h3>${esc(w.name || '（名前なし）')}</h3><div class="meta"><span class="badge quiet">${esc(WISH_KINDS[w.kind] || '')}</span>${sp ? `<span class="badge quiet">${esc(sp.name)}</span>` : ''}<span class="badge ${w.status === 'have' ? 'ok' : ''}">${esc(WISH_ST[w.status])}</span></div></div><span class="price">${w.price ? '¥' + (+w.price).toLocaleString('ja-JP') : ''}</span></button>${u ? `<a class="icon-btn" href="${esc(u)}" target="_blank" rel="noopener noreferrer" aria-label="お店のページを開く">${ico('ext')}</a>` : ''}</div>`; }).join('')}</div>`;
}
function fWish(w = {}) {
  const sps = Object.fromEntries(list('spaces').map(x => [x.id, x.name || '（名前なし）']));
  return `<form data-form="wishes" data-id="${esc(w.id || '')}">${sheetHead(w.id ? '直す' : '欲しいものを追加')}
  ${input('name', '名前', w.name, { ph: '例：無垢材のダイニングテーブル' })}
  <div class="g2">${select('kind', '種類', WISH_KINDS, w.kind || 'furniture')}${select('status', '状態', WISH_ST, w.status || 'want')}</div>
  <div class="g2">${input('price', '値段（円）', w.price || '', { type: 'text', attrs: 'inputmode="numeric"', ph: '例：120000', opt: true })}${Object.keys(sps).length ? select('spaceId', '置く場所', sps, w.spaceId, { none: '決めていない', opt: true }) : ''}</div>
  ${input('url', 'お店・商品のURL', w.url, { type: 'url', ph: 'https://', opt: true })}
  ${area('memo', 'メモ', w.memo, { opt: true })}
  ${photoField(w.photos)}${stateShare(MKD(w), false)}${histNote(w)}${actions(w, 'wishes')}</form>`;
}

/* ===== 保存したもの（写真・URL・SNS・文章） ===== */
function vClips() {
  const cs = list('clips').sort((a, b) => b.c - a.c);
  const btns = `<div class="addrow"><button type="button" class="btn pri" data-act="new" data-col="clips" data-type="photo">${ico('photo')}写真</button><button type="button" class="btn" data-act="new" data-col="clips" data-type="url">${ico('link')}URL</button><button type="button" class="btn" data-act="new" data-col="clips" data-type="sns">${ico('heart')}SNSの投稿</button><button type="button" class="btn" data-act="new" data-col="clips" data-type="text">${ico('text')}文章</button></div>`;
  if (!cs.length) return `${btns}${emptyBox('mountain', '気になったものを保存', '写真、お店や記事のURL、SNSで見つけた投稿、心に残った文章。理想像や部屋にひもづけたり、イメージボードに並べたりできます。', '')}`;
  return `${btns}<p class="muted">${cs.length}件　｜　★はイメージボードに入っているもの</p><div class="cgrid">${cs.map(clipCard).join('')}</div>`;
}
export function clipCard(c) {
  const onB = (S.boards[0] || { items: [] }).items.includes(c.id); const u = safeUrl(c.url);
  const top = c.photos[0] ? phImg(c.photos[0], '') : c.type === 'text' ? `<div class="cl-text">${esc((c.text || '').slice(0, 90))}</div>` : `<div class="cl-link">${ico(c.type === 'sns' ? 'heart' : 'link', 1.2)}<span>${esc(c.site || hostOf(u) || '')}</span></div>`;
  return `<div class="card ccard"><button type="button" class="ccard-main" data-act="edit" data-col="clips" data-id="${esc(c.id)}"><div class="ccard-top">${top}</div><div class="ccard-b"><span class="badge quiet">${esc(CLIP_TYPES[c.type])}${c.site ? '・' + esc(c.site) : ''}</span><h3>${esc(c.title || (c.type === 'text' ? '文章' : hostOf(u)) || '（タイトルなし）')}</h3></div></button>
  <div class="ccard-act"><button type="button" class="icon-btn ${onB ? 'on' : ''}" data-act="boardToggle" data-id="${esc(c.id)}" aria-pressed="${onB}" aria-label="イメージボードに${onB ? '入っています（外す）' : '入れる'}">${onB ? '★' : '☆'}</button>${u ? `<a class="icon-btn" href="${esc(u)}" target="_blank" rel="noopener noreferrer" aria-label="元のページを開く">${ico('ext')}</a>` : ''}</div></div>`;
}
function fClip(c = {}, type) {
  const t = c.type || type || 'photo';
  const vs = Object.fromEntries(sortVisions(list('visions')).map(v => [v.id, (v.title || ageLabel(v) + 'の自分')]));
  const sps = Object.fromEntries(list('spaces').map(x => [x.id, x.name || '（名前なし）']));
  const onB = c.id ? (S.boards[0] || { items: [] }).items.includes(c.id) : true;
  const hintSns = `<p class="note">サーバーを持たない作りのため、投稿の画像や文章を自動で取り込むことはできません。<b>投稿のURL</b>と、<b>スクリーンショット</b>や<b>気になった文章</b>を自分で貼っておくと、あとで投稿が消えても見返せます。</p>`;
  return `<form data-form="clips" data-id="${esc(c.id || '')}">${sheetHead(c.id ? '直す' : '保存する')}
  ${seg('type', '種類', CLIP_TYPES, t)}
  ${t === 'sns' ? hintSns : ''}
  ${t === 'url' || t === 'sns' ? input('url', t === 'sns' ? '投稿のURL' : 'URL', c.url, { type: 'url', ph: 'https://' }) : ''}
  ${input('title', 'タイトル', c.title, { ph: t === 'text' ? '例：好きな本の一節' : '例：理想のキッチン', opt: true })}
  ${t === 'text' || t === 'sns' ? area('text', t === 'sns' ? '投稿の文章（貼り付け）' : '文章', c.text, { rows: 4, opt: t === 'sns' }) : ''}
  ${photoField(c.photos, t === 'sns' ? 'スクリーンショット' : '写真')}
  ${area('note', '自分のメモ（どこが好き？取り入れたいところは？）', c.note, { opt: true })}
  <div class="g2">${Object.keys(vs).length ? select('visionId', 'どの理想像に関係する？', vs, c.visionId, { none: '指定しない', opt: true }) : ''}${Object.keys(sps).length ? select('spaceId', 'どの部屋に関係する？', sps, c.spaceId, { none: '指定しない', opt: true }) : ''}</div>
  ${catChips(c.cats || [])}
  <label class="chk solo"><input type="checkbox" name="onBoard" ${onB ? 'checked' : ''}><span>イメージボードに並べる</span></label>
  ${stateShare(MKD(c), false)}${histNote(c)}${actions(c, 'clips')}</form>`;
}

/* ===== イメージボード ===== */
function vBoard() {
  const b = S.boards[0]; const items = (b ? b.items : []).map(id => get('clips', id)).filter(Boolean);
  const rest = list('clips').filter(c => !items.includes(c));
  return `<div class="bar-row"><p class="muted">${items.length}枚　｜　保存したものから選んで並べます</p><button type="button" class="btn pri" data-act="new" data-col="clips" data-type="photo">${ico('plus', 2)}写真を追加</button></div>
  ${items.length ? `<div class="mboard">${items.map((c, i) => `<figure class="mb-item ${i === 0 ? 'big' : ''}">${c.photos[0] ? phImg(c.photos[0], c.title) : c.type === 'text' ? `<div class="cl-text">${esc((c.text || c.title || '').slice(0, 120))}</div>` : `<div class="cl-link">${ico('link', 1.2)}<span>${esc(c.title || hostOf(c.url))}</span></div>`}
    ${c.title ? `<figcaption>${esc(c.title)}</figcaption>` : ''}<div class="mb-tools"><button type="button" class="icon-btn sm" data-act="bmove" data-id="${esc(c.id)}" data-d="-1" aria-label="前へ">${ico('up')}</button><button type="button" class="icon-btn sm" data-act="bmove" data-id="${esc(c.id)}" data-d="1" aria-label="後ろへ">${ico('down')}</button><button type="button" class="icon-btn sm" data-act="boardToggle" data-id="${esc(c.id)}" aria-label="ボードから外す">${ico('close')}</button></div></figure>`).join('')}</div>`
    : emptyBox('aurora', 'イメージボードはまだ空です', '保存した写真や言葉を、ここに並べて眺められます。ホームにも表示されます。', '')}
  ${rest.length ? `<h2 class="h2s" style="margin-top:28px">保存したもの（ボードに入っていないもの）</h2><div class="cgrid">${rest.map(clipCard).join('')}</div>` : ''}`;
}

/* ===== 開く・保存する ===== */
const FORMS = { visions: fVision, lifestyle: fLife, spaces: fSpace, wishes: fWish, clips: fClip };
export function openForm(col, id, type) {
  const rec = id ? get(col, id) : null;
  if (id && !rec) return;
  openSheet(FORMS[col](rec || {}, type), '入力');
}
export const reopenAs = (form, type) => { const fd = new FormData(form); const draft = formToRec('clips', fd); draft.type = type; draft.id = form.dataset.id ? form.dataset.id : undefined; const keep = draft.id ? Object.assign({}, get('clips', draft.id), draft) : draft; openSheet(fClip(keep, type), '入力'); };

function formToRec(col, fd) {
  const g = k => (fd.get(k) ?? '').toString().trim();
  const photos = (() => { try { return JSON.parse(fd.get('photos') || '[]'); } catch (e) { return []; } })();
  const base = { photos, share: g('share') || 'private' };
  if (fd.has('state')) base.state = g('state') || 'current';
  if (col === 'visions') {
    const age = g('age') === '' ? null : Math.max(0, Math.min(120, Math.round(num(g('age')))));
    const items = VISION_ASPECTS.map(([k]) => ({ aspect: k, text: g('asp_' + k) })).filter(i => i.text);
    return { ...base, age, when: g('when'), title: g('title'), summary: g('summary'), items };
  }
  if (col === 'lifestyle') return { ...base, kind: g('kind') || 'life', title: g('title'), text: g('text'), cats: fd.getAll('cats') };
  if (col === 'spaces') return { ...base, kind: g('kind') || 'room', name: g('name'), parent: g('parent'), style: g('style'), notes: g('notes') };
  if (col === 'wishes') return { ...base, name: g('name'), kind: g('kind'), status: g('status'), price: num(g('price')), spaceId: g('spaceId'), url: g('url'), memo: g('memo') };
  if (col === 'clips') { const url = g('url'); return { ...base, type: g('type') || 'photo', url, site: snsOf(url), title: g('title'), text: g('text'), note: g('note'), visionId: g('visionId'), spaceId: g('spaceId'), cats: fd.getAll('cats'), onBoard: fd.get('onBoard') === 'on' }; }
  return base;
}
/* 保存。戻り値はエラーメッセージ（なければ null） */
export function saveForm(form) {
  const col = form.dataset.form, id = form.dataset.id; const fd = new FormData(form);
  const r = formToRec(col, fd);
  if (col === 'clips') {
    if ((r.type === 'url' || r.type === 'sns') && r.url && !safeUrl(r.url)) return 'URLは https:// から始まる形で入れてください';
    if (r.type === 'url' && !r.url) return 'URLを入れてください';
    if (r.type === 'photo' && !r.photos.length) return '写真を1枚以上選んでください';
    if (r.type === 'text' && !r.text && !r.title) return '文章を入れてください';
    if (r.type === 'sns' && !r.url && !r.photos.length && !r.text) return 'URL・スクリーンショット・文章のどれかを入れてください';
  }
  if (col === 'wishes' && !r.name) return '名前を入れてください';
  if (col === 'spaces' && !r.name) return '名前を入れてください';
  if (col === 'lifestyle' && !r.title && !r.text) return 'タイトルか本文を入れてください';
  if (col === 'wishes' && r.url && !safeUrl(r.url)) return 'URLは https:// から始まる形で入れてください';
  if (col === 'visions' && r.age == null && !r.when && !r.title && !r.summary && !r.items.length) return '年齢か、ひとことだけでも入れてください';
  const onBoard = r.onBoard; delete r.onBoard;
  let rec;
  if (id) rec = update(col, id, r); else rec = add(col, r);
  if (col === 'clips' && rec) boardToggle('main', rec.id, !!onBoard);
  return null;
}
export const LABEL = { visions: '理想像', lifestyle: '暮らし・価値観', spaces: '住まい', wishes: '欲しいもの', clips: '保存したもの', goals: '目標', current: 'いまの自分', skills: '資格・スキル', costs: 'お金の項目', muses: '憧れ', scenarios: 'シナリオ', lifelog: '記録', consults: 'AI相談の記録', talks: '話し合うこと' };
