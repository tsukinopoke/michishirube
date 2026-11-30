/* 小さな道具（どの画面からも使う） */
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clone = o => JSON.parse(JSON.stringify(o));
/* ID：時刻＋乱数（My100と同じ考え方の文字列ID） */
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const now = () => Date.now();
export const ds = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const today = () => ds(new Date());
export const curY = () => new Date().getFullYear();
export const fmtDay = t => { if (!t) return ''; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const fmtFull = t => { if (!t) return ''; const d = new Date(t); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
export const yen = n => '¥' + Math.round(+n || 0).toLocaleString('ja-JP');
export const num = v => { const n = Number(String(v ?? '').replace(/[,，¥円\s]/g, '')); return Number.isFinite(n) ? n : 0; };
export const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const INAPP = /Line\/|FBAN|FBAV|Instagram|MicroMessenger|Twitter|Discord/i.test(navigator.userAgent);
/* URLとして安全か（javascript: などを弾く） */
export const safeUrl = u => { try { const x = new URL(String(u).trim()); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };
export const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
/* SNSの種類をURLから当てる（自動取得はしない。表示用の名前だけ） */
export const snsOf = u => {
  const h = hostOf(u);
  if (/instagram\.com$/.test(h)) return 'Instagram';
  if (/(^|\.)x\.com$|twitter\.com$/.test(h)) return 'X';
  if (/pinterest\./.test(h) || /pin\.it$/.test(h)) return 'Pinterest';
  if (/tiktok\.com$/.test(h)) return 'TikTok';
  if (/youtube\.com$|youtu\.be$/.test(h)) return 'YouTube';
  if (/threads\.(net|com)$/.test(h)) return 'Threads';
  if (/roomclip\.jp$/.test(h)) return 'RoomClip';
  return '';
};
export const ageAt = (birthYear, year) => birthYear ? year - birthYear : null;
export const yearAtAge = (birthYear, age) => birthYear && age != null ? birthYear + age : null;
