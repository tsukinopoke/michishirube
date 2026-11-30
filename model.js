/* データの形・作り方・合体・引っ越し（形の説明は docs/DATA.md） */
import { uid, now, clone } from './util.js';

export const DATA_V = 1;

/* 人生カテゴリー（要件定義書 5-1） */
export const BASE_CATS = [
  ['family', '家族・パートナー'], ['kids', '子ども・子育て'], ['career', 'キャリア・仕事'], ['money', 'お金・資産'],
  ['home', '住まい・暮らし'], ['learn', '知識・教養'], ['look', '外見・美容'], ['health', '健康・身体'],
  ['hobby', '趣味・経験'], ['social', '人間関係・社会'], ['mind', '人生観・精神的豊かさ'], ['other', 'その他']
];
/* 理想像の見出し（要件定義書 4-3）。年齢別の理想像の中で使う */
export const VISION_ASPECTS = [
  ['look', '外見・ファッション'], ['belong', '持ち物・愛用品'], ['learn', '知識・教養'], ['mind', '内面・価値観'],
  ['manner', '話し方・振る舞い'], ['habit', '生活習慣'], ['home', '住まい・暮らし'], ['people', '人間関係'],
  ['family', '家族・パートナー'], ['career', '仕事・キャリア'], ['money', '経済状況'], ['other', 'その他']
];
export const LIFE_KINDS = { life: '理想の暮らし', value: '大切にしたいこと', day: '理想の一日', other: 'そのほか' };
export const SPACE_KINDS = { home: '家全体', room: '部屋' };
export const WISH_KINDS = { furniture: '家具', appliance: '家電', goods: '雑貨', fashion: '服・小物', other: 'そのほか' };
export const WISH_ST = { want: '欲しい', thinking: '検討中', have: '手に入れた', dropped: 'やめた' };
export const CLIP_TYPES = { photo: '写真', url: 'URL', sns: 'SNSの投稿', text: '文章・メモ' };
/* 「現在・過去・未定」を区別する（要件 12-5・19-2） */
export const STATES = { current: '今の考え', undecided: '未定・検討中', past: '過去の考え' };
export const SHARE = { private: '自分だけ', partner: 'パートナーと共有' };

/* 記録の種類ごとの入れ物（順番が画面とデータの説明の順番） */
export const COLS = ['visions', 'lifestyle', 'spaces', 'wishes', 'clips', 'boards', 'muses', 'cats',
  'goals', 'events', 'relations', 'current', 'scenarios', 'lifelog'];
/* 今は使わないが、後の段階のために空で持っておく入れ物 */
export const RESERVED = ['muses', 'goals', 'events', 'relations', 'current', 'scenarios', 'lifelog'];

export function blank() {
  return {
    app: 'michishirube', v: DATA_V,
    profile: { name: '', birthYear: null, birthMonth: null, statement: '', heroPhoto: '', c: 1, u: 1 },
    visions: [], lifestyle: [], spaces: [], wishes: [], clips: [],
    boards: [{ id: 'main', title: 'イメージボード', items: [], c: 1, u: 1 }],
    muses: [], cats: BASE_CATS.map(([id, name], i) => ({ id, name, base: true, order: i, hidden: false, c: 1, u: 1 })),
    goals: [], events: [], relations: [], current: [], scenarios: [], lifelog: [],
    deleted: {}, photoMap: {}
  };
}

const common = () => ({ id: uid(), share: 'private', state: 'current', hist: [], c: now(), u: now() });
export const MK = {
  visions: o => Object.assign({ ...common(), age: null, when: '', title: '', summary: '', items: [], photos: [] }, o),
  lifestyle: o => Object.assign({ ...common(), kind: 'life', title: '', text: '', photos: [], cats: [] }, o),
  spaces: o => Object.assign({ ...common(), kind: 'room', name: '', parent: '', style: '', notes: '', photos: [] }, o),
  wishes: o => Object.assign({ ...common(), name: '', kind: 'furniture', spaceId: '', price: 0, url: '', status: 'want', memo: '', photos: [] }, o),
  clips: o => Object.assign({ ...common(), type: 'photo', title: '', url: '', site: '', text: '', note: '', photos: [], cats: [], visionId: '', spaceId: '' }, o),
  boards: o => Object.assign({ id: uid(), title: '', items: [], c: now(), u: now() }, o),
  cats: o => Object.assign({ id: uid(), name: '', base: false, order: 99, hidden: false, c: now(), u: now() }, o)
};

/* 変更するときは必ずこれを通す：u を更新し、変わる前の値を履歴に残す（要件 1-4「過去の考えを消さない」） */
const HIST_MAX = 30;
const NO_HIST = new Set(['u', 'c', 'hist', 'id']);
export function applyChange(rec, changes) {
  const before = {};
  for (const [k, v] of Object.entries(changes)) {
    if (NO_HIST.has(k)) continue;
    if (JSON.stringify(rec[k]) !== JSON.stringify(v)) before[k] = rec[k] === undefined ? null : clone(rec[k]);
  }
  if (!Object.keys(before).length) return false;
  if (Array.isArray(rec.hist)) { rec.hist.unshift({ at: now(), f: before }); rec.hist.length = Math.min(rec.hist.length, HIST_MAX); }
  Object.assign(rec, changes, { u: now() });
  return true;
}

/* 読み込んだデータを今の形にそろえる（古い版から新しい版への引っ越しもここ） */
export function migrate(d) {
  if (!d || typeof d !== 'object') return null;
  if (d.app && d.app !== 'michishirube') return null;
  const o = Object.assign(blank(), d);
  o.app = 'michishirube';
  for (const k of COLS) if (!Array.isArray(o[k])) o[k] = [];
  if (!o.profile || typeof o.profile !== 'object') o.profile = blank().profile;
  o.profile = Object.assign(blank().profile, o.profile);
  if (!o.deleted || typeof o.deleted !== 'object') o.deleted = {};
  if (!o.photoMap || typeof o.photoMap !== 'object') o.photoMap = {};
  for (const c of blank().cats) if (!o.cats.find(x => x.id === c.id) && !(o.deleted[c.id] >= 1)) o.cats.push(c);
  if (!o.boards.find(b => b.id === 'main') && !(o.deleted.main >= 1)) o.boards.unshift(blank().boards[0]);
  for (const k of Object.keys(MK)) o[k] = o[k].filter(r => r && r.id).map(r => Object.assign(MK[k]({ id: r.id, c: r.c || 1, u: r.u || 1 }), r));
  // v は下げない（新しい版のデータを古いアプリで開いても項目を消さないため）
  o.v = Math.max(DATA_V, +d.v || 0);
  return o;
}

/* 合体：1件ずつ u が新しいほうを残す。消した印（deleted）のほうが新しければ消す。知らない項目も残す */
function mergeArr(x = [], y = [], del) {
  const m = {};
  for (const i of [...y, ...x]) { if (!i || !i.id) continue; const c = m[i.id]; if (!c || (i.u || 0) >= (c.u || 0)) m[i.id] = i; }
  return Object.values(m).filter(i => !(del[i.id] >= (i.u || 0)));
}
export function merge(a, b) {
  b = migrate(b); if (!b) return a;
  a = migrate(a) || blank();
  const del = { ...(b.deleted || {}) };
  for (const [k, v] of Object.entries(a.deleted || {})) del[k] = Math.max(v, del[k] || 0);
  const out = { ...b, ...a, deleted: del, v: Math.max(a.v || 0, b.v || 0) };
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const x = a[k], y = b[k];
    if (Array.isArray(x) || Array.isArray(y)) {
      const arr = [...(x || []), ...(y || [])];
      if (arr.every(i => i && typeof i === 'object' && i.id)) out[k] = mergeArr(x, y, del);
    }
  }
  out.profile = (b.profile.u || 0) > (a.profile.u || 0) ? b.profile : a.profile;
  out.photoMap = { ...b.photoMap, ...a.photoMap };
  return migrate(out);
}

/* 写真IDをすべて集める（同期・書き出し・掃除で使う） */
export function photoIds(S) {
  const ids = new Set();
  for (const k of ['visions', 'lifestyle', 'spaces', 'wishes', 'clips', 'muses']) for (const r of S[k] || []) for (const p of r.photos || []) ids.add(p);
  if (S.profile && S.profile.heroPhoto) ids.add(S.profile.heroPhoto);
  return [...ids];
}

/* 読み込むファイルの中身を確かめる（バックアップの形 or データ本体） */
export function readImport(obj) {
  if (!obj || typeof obj !== 'object') return { error: 'ファイルの中身が読めませんでした' };
  if (obj.app === 'my100') return { error: 'これはMy100のファイルです。みちしるべには読み込めません' };
  const data = obj.data && typeof obj.data === 'object' ? obj.data : obj;
  if (data.app && data.app !== 'michishirube') return { error: 'みちしるべのファイルではないようです' };
  const looks = COLS.some(k => Array.isArray(data[k])) || data.profile;
  if (!looks) return { error: 'みちしるべのデータが見つかりませんでした' };
  if (+data.v > DATA_V) return { data: migrate(data), photos: obj.photos || {}, warn: 'このファイルは新しい版のアプリで作られています。知らない項目も消さずに残します。' };
  return { data: migrate(data), photos: obj.photos || {} };
}
export const countAll = S => ({ visions: S.visions.length, lifestyle: S.lifestyle.length, spaces: S.spaces.length, wishes: S.wishes.length, clips: S.clips.length });
