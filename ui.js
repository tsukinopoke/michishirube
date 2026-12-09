/* 画面の共通部品：アイコン・トースト・確認・下から出る入力画面・写真の表示・仮の風景画 */
import { $, esc } from './util.js';
import { phGet } from './drive.js';
import { phCached } from './db.js';

const P = {
  home: 'M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  ideal: 'M12 3l2.2 5.6L20 9.3l-4.4 3.9 1.3 5.8L12 16l-4.9 3 1.3-5.8L4 9.3l5.8-.7z',
  plan: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  analysis: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
  money: 'M3 6h18v13H3zM3 10h18M16 14h2',
  log: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  partner: 'M9 6a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM16 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM3 19c.8-3 3.2-5 6-5s5.2 2 6 5M14.5 15.2c2.6-.6 5 .8 6 3.8',
  ai: 'M4 5h16v11H9l-5 4z',
  settings: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  plus: 'M12 5v14M5 12h14', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  photo: 'M4 6h16v13H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01', link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  text: 'M5 6h14M5 11h14M5 16h9', close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7.5', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6',
  board: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', cloud: 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9z', download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14', sofa: 'M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 11h18v6H3zM5 17v2M19 17v2', bag: 'M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z', clock: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16zM12 8v4l3 2', ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6'
};
export const ico = (n, w = 1.5) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || ''}"/></svg>`;
export const MARK = `<img class="mark" src="logo-mark.png" alt="" width="36" height="36">`;

/* ===== トースト（下に出る短いお知らせ）===== */
let tt = null;
export function toast(msg, undo, label = '元に戻す') {
  const t = $('#toast'); $('#toastMsg').textContent = msg; const b = $('#toastBtn');
  b.hidden = !undo; b.textContent = label; b.onclick = () => { t.hidden = true; undo && undo(); };
  t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 3000);
}
/* ===== 確認（はい／やめる）===== */
export function ask(msg, ok = 'OK', onlyOk = false, danger = false) {
  return new Promise(res => {
    const a = $('#ask'); $('#askMsg').textContent = msg;
    const y = $('#askOk'), n = $('#askNo'); y.textContent = ok; n.hidden = onlyOk; y.classList.toggle('danger', !!danger);
    const done = v => { a.hidden = true; y.onclick = n.onclick = null; res(v); };
    y.onclick = () => done(true); n.onclick = () => done(false); a.hidden = false; y.focus();
  });
}
/* ===== 下から出る入力画面（PCでは中央）===== */
let lastFocus = null;
export function openSheet(html, label = '入力') {
  lastFocus = document.activeElement;
  const m = $('#sheetWrap'), box = $('#sheet');
  box.innerHTML = html; box.setAttribute('aria-label', label); m.hidden = false;
  if (window.__openMore) box.querySelectorAll('details.more-f').forEach(d => { d.open = true; });   // 自動テスト用 document.body.classList.add('noscroll');
  const f = box.querySelector('input:not([type=hidden]):not([type=file]),textarea,select'); if (f && matchMedia('(min-width:900px)').matches) f.focus();
  hydrate(box);
}
export function closeSheet() { $('#sheetWrap').hidden = true; $('#sheet').innerHTML = ''; document.body.classList.remove('noscroll'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
export const sheetOpen = () => !$('#sheetWrap').hidden;

/* ===== 写真：<img data-ph="写真ID"> を見つけたら、あとから中身を入れる ===== */
export function phImg(id, alt = '', cls = '') {
  const c = phCached(id);
  return `<img class="${cls}" data-ph="${esc(id)}" alt="${esc(alt)}" ${c ? `src="${c}"` : ''} loading="lazy">`;
}
export async function hydrate(root = document) {
  for (const im of root.querySelectorAll('img[data-ph]:not([src])')) {
    const v = await phGet(im.dataset.ph);
    if (v) im.src = v; else im.classList.add('missing');
  }
}

/* ===== 仮の風景画（写真が入るまでの代わり。画像素材 IMG-01〜11 に差し替える）===== */
const SC = {
  dawn: `<rect width="100" height="56" fill="#E3DBE0"/><circle cx="68" cy="50" r="6" fill="#FBEDF1"/><path d="M0 56C20 50 40 52 60 50S90 48 100 50V56Z" fill="#B5C1D3"/><rect y="56" width="100" height="44" fill="#AEB8CC"/><rect x="60" y="60" width="16" height="1.5" fill="#FBEDF1"/>`,
  window: `<rect width="100" height="100" fill="#EBEEF3"/><rect x="28" y="12" width="44" height="56" fill="#D3DBE8" stroke="#fff" stroke-width="2.5"/><path d="M50 12v56M28 40h44" stroke="#fff" stroke-width="1.5"/><rect x="8" y="76" width="84" height="5" fill="#C8CFDB"/><rect x="66" y="62" width="8" height="14" rx="2" fill="#fff"/>`,
  mountain: `<rect width="100" height="100" fill="#E2E3EB"/><path d="M0 64 26 30 44 50 62 22 100 64Z" fill="#A3B2C9"/><path d="M40 64 62 22 80 42 100 30V64Z" fill="#C3CAD7"/><rect y="64" width="100" height="36" fill="#CCD3E0"/>`,
  desk: `<rect width="100" height="100" fill="#EFF1F5"/><rect x="14" y="62" width="44" height="9" fill="#5D76A6"/><rect x="18" y="53" width="38" height="9" fill="#B4C3DA"/><rect x="12" y="71" width="50" height="9" fill="#C8CFDB"/><path d="M68 56h18v16a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z" fill="#fff"/>`,
  aurora: `<rect width="100" height="100" fill="#34405E"/><path d="M-4 52C16 34 40 46 56 28S82 14 104 10" stroke="#9FD3C2" stroke-width="10" fill="none" opacity=".55"/><path d="M-4 66C18 52 40 60 60 44S86 34 104 30" stroke="#BCCDE6" stroke-width="8" fill="none" opacity=".5"/><rect y="82" width="100" height="18" fill="#2B2F45"/>`,
  sprout: `<rect width="100" height="100" fill="#EEF0F3"/><ellipse cx="50" cy="78" rx="28" ry="8" fill="#C8CFDB"/><path d="M50 76V46" stroke="#5F7C5F" stroke-width="3"/><ellipse cx="40" cy="48" rx="11" ry="6" fill="#8DA987" transform="rotate(-25 40 48)"/><ellipse cx="61" cy="41" rx="12" ry="7" fill="#8DA987" transform="rotate(25 61 41)"/>`,
  house: `<rect width="100" height="100" fill="#E4E8EF"/><rect y="72" width="100" height="28" fill="#C9D0C3"/><path d="M28 72V50L50 32 72 50V72Z" fill="#fff"/><path d="M23 52 50 28 77 52" stroke="#6F8DBF" stroke-width="5" fill="none"/><rect x="45" y="56" width="10" height="16" fill="#B7BED0"/>`,
  sea: `<rect width="100" height="60" fill="#E6DDDF"/><circle cx="64" cy="54" r="8" fill="#FBEDF1"/><rect y="60" width="100" height="40" fill="#A9B4C9"/><rect x="54" y="66" width="20" height="2" fill="#FBEDF1"/>`,
  empty: `<rect width="100" height="100" fill="#EFF2F6"/><path d="M0 64H100" stroke="#CCD6E4" stroke-width="1.5"/>`
};
export const SCENES = Object.keys(SC);
/* 0.10.1〜：風景の絵はやめて、うすいピンクと水色の光だけの絵にする（キーごとに光の位置を変える） */
const GL = { dawn: [20, 25, 80, 70], window: [75, 20, 25, 80], mountain: [30, 70, 75, 30], desk: [80, 75, 20, 25], aurora: [50, 20, 50, 85], sprout: [25, 80, 80, 20], house: [70, 65, 30, 30], sea: [20, 60, 85, 45], empty: [35, 35, 70, 70] };
export const scene = (k, cls = '') => { const [x1, y1, x2, y2] = GL[k] || GL.empty; const id = 'g' + Math.random().toString(36).slice(2, 7);
  return `<svg class="scene ${cls}" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="${id}a"><stop offset="0" style="stop-color:var(--lgA)" stop-opacity=".9"/><stop offset="1" style="stop-color:var(--lgA)" stop-opacity="0"/></radialGradient><radialGradient id="${id}b"><stop offset="0" style="stop-color:var(--lgB)" stop-opacity=".95"/><stop offset="1" style="stop-color:var(--lgB)" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="#FBF8F9"/><circle cx="${x1}" cy="${y1}" r="55" fill="url(#${id}a)"/><circle cx="${x2}" cy="${y2}" r="60" fill="url(#${id}b)"/></svg>`; };
/* 年齢ごとの丸い絵（写真がないとき）*/
export const ageScene = age => age == null ? 'aurora' : age < 34 ? 'sprout' : age < 39 ? 'house' : age < 48 ? 'desk' : age < 58 ? 'mountain' : age < 75 ? 'sea' : 'empty';
export const HERO = `<svg class="hero-art" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="hrA"><stop offset="0" stop-color="#F4CBD6" stop-opacity=".85"/><stop offset="1" stop-color="#F4CBD6" stop-opacity="0"/></radialGradient><radialGradient id="hrB"><stop offset="0" stop-color="#C6DAF1" stop-opacity=".9"/><stop offset="1" stop-color="#C6DAF1" stop-opacity="0"/></radialGradient></defs><rect width="1200" height="300" fill="#FFFDFD"/><ellipse cx="180" cy="40" rx="520" ry="260" fill="url(#hrA)"/><ellipse cx="1040" cy="30" rx="560" ry="280" fill="url(#hrB)"/></svg>`;
