/* データの形・作り方・合体・引っ越し（形の説明は DATA.md） */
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
  'goals', 'events', 'relations', 'current', 'scenarios', 'lifelog', 'skills', 'costs', 'gaps', 'consults', 'talks'];
/* 今は使わないが、後の段階のために空で持っておく入れ物 */
export const RESERVED = ['events'];
/* 目標どうしのつながり（要件 6-3）。from 側から見た言い方 / to 側から見た言い方 */
export const REL_TYPES = {
  need: ['のために必要', 'が必要'],
  before: ['より先に終わらせる', 'のあとで'],
  condition: ['が整ったら始める', 'が整ったら始まる'],
  parallel: ['と同時に進めたい', 'と同時に進めたい'],
  affects: ['に影響する', 'から影響を受ける'],
  choice: ['とどちらかを選ぶ', 'とどちらかを選ぶ']
};

/* 目標（要件 6-1・6-2） */
export const GOAL_TYPES = { once: '一度やれば終わり', yearly: '毎年取り組む', routine: '毎月・毎日つづける', keep: '維持しつづける', multi: '数年かけて実現', deadline: '年齢・期限がある', someday: '時期は未定' };
export const GOAL_ST = { idea: '検討中', todo: 'まだ', doing: '進行中', done: '達成', hold: '保留', dropped: 'やめた' };
export const PRIORITY = { high: '高い', mid: 'ふつう', low: '低い' };
/* 時期の決め方（要件 11-3）：年齢 / 西暦 / 期間 / 出来事基準 / 未定 */
export const WHEN_TYPES = { age: '年齢で', year: '西暦で', range: '期間で', event: '出来事を基準に', none: 'まだ決めない' };
/* いまの自分（要件 8-2）。見出しは理想像と同じものを使い、横に並べて比べる */
export const CONFIDENCE = { sure: 'たしか', rough: 'だいたい', unsure: 'あやふや' };
/* 第3段階：資格・スキル・経験（要件 9章） */
export const SKILL_KINDS = { cert: '資格', knowledge: '専門知識', language: '言語', tech: '技術', work: '経験したい仕事', activity: '挑戦したい活動', place: '行ってみたい場所' };
export const SKILL_ST = { want: 'これから', doing: '取り組み中', done: '身についた', hold: '保留' };
/* お金（要件 10-2） */
export const COST_TYPES = { once: '一度だけ', saving: '将来のための積立', yearly: '毎年', monthly: '毎月', keep: '維持費（毎月）' };
/* 0.12.0：見た目の色（profile.theme）。どの端末でも同じ色になるよう、データに入れて同期する */
export const THEMES = { dream: ['ゆめ（ラベンダー）', '#C9C0EE'], sakura: ['さくら', '#EFC6D0'], sky: ['みずいろ', '#C3D8F1'], mint: ['ミント', '#BFE3D5'], peach: ['ピーチ', '#F6CDB8'], mono: ['モノトーン', '#D9D6D9'] };
/* 第4段階：憧れの人物・対象（要件 4-4） */
export const MUSE_KINDS = { real: '実在の人物', sns: 'SNSで見た人', fiction: '映画・ドラマ・本の登場人物', history: '歴史上の人物', street: '街で見かけた人', image: '写真・イラスト', place: '部屋・建物・場所', life: '暮らし方・ライフスタイル' };
/* 記録・振り返り（要件 12-2） */
export const LOG_KINDS = { done: 'できたこと', place: '訪れた場所', exp: '経験したこと', surprise: '想定外の出来事', interest: '新しい興味', changed: '考えが変わった', next: 'これから変えたいこと', closer: '理想に近づいた実感' };
/* パートナーと話し合うこと（要件 13-3） */
export const TALK_ST = { notyet: 'まだ話していない', talking: '話し合い中', same: '意見が同じ', diff: '意見がちがう（それでOK）', agreed: '合意した' };
/* ギャップの判定（要件 8-3） */
export const GAP_LV = { ok: 'できている', some: '少し足りない', lack: '足りない', unknown: 'まだわからない' };

export function blank() {
  return {
    app: 'michishirube', v: DATA_V,
    profile: { name: '', birthYear: null, birthMonth: null, statement: '', heroPhoto: '', dismissed: {}, c: 1, u: 1 },
    visions: [], lifestyle: [], spaces: [], wishes: [], clips: [],
    boards: [{ id: 'main', title: 'イメージボード', items: [], c: 1, u: 1 }],
    muses: [], cats: BASE_CATS.map(([id, name], i) => ({ id, name, base: true, order: i, hidden: false, c: 1, u: 1 })),
    goals: [], events: [], relations: [], current: [], scenarios: [], lifelog: [], skills: [], costs: [], gaps: [], consults: [], talks: [],
    shareCfg: { me: '', name: '', email: '', partnerFileId: '', u: 0 }, partner: null,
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
  cats: o => Object.assign({ id: uid(), name: '', base: false, order: 99, hidden: false, c: now(), u: now() }, o),
  goals: o => Object.assign({ ...common(), title: '', detail: '', type: 'once', status: 'todo', cat: '', why: '', ideal: '', whenType: 'none', age: null, year: null, yearEnd: null, event: '', priority: 'mid', cost: 0, costType: 'once', saved: 0, spent: 0, myShare: 100, skills: '', exp: '', progress: 0, unknowns: '', notes: '', visionId: '', related: [], links: [], photos: [] }, o),
  current: o => Object.assign({ ...common(), aspect: 'other', text: '', confidence: 'rough', basis: '', kind: 'now' }, o),
  relations: o => Object.assign({ id: uid(), from: '', to: '', type: 'need', note: '', c: now(), u: now() }, o),
  skills: o => Object.assign({ ...common(), name: '', kind: 'cert', status: 'want', year: null, priority: 'mid', cost: 0, progress: 0, goalIds: [], notes: '' }, o),
  costs: o => Object.assign({ ...common(), title: '', type: 'monthly', amount: 0, startYear: null, endYear: null, cat: 'hobby', myShare: 100, notes: '' }, o),
  muses: o => Object.assign({ ...common(), name: '', kind: 'real', url: '', desc: '', attraction: '', adopt: '', ages: '', actions: '', cats: [], photos: [] }, o),
  scenarios: o => Object.assign({ ...common(), state: 'undecided', title: '', question: '', basis: '', options: [], leaning: '', notes: '' }, o),
  lifelog: o => Object.assign({ ...common(), date: '', kind: 'done', title: '', text: '', photos: [], goalId: '', visionId: '' }, o),
  talks: o => Object.assign({ id: uid(), topic: '', cat: '', key: '', views: {}, status: 'notyet', agreement: '', reason: '', goalId: '', hist: [], c: now(), u: now() }, o),
  consults: o => Object.assign({ id: uid(), date: '', theme: 'free', question: '', advice: '', proposed: 0, applied: 0, c: now(), u: now() }, o),
  gaps: o => Object.assign({ id: uid(), visionId: '', aspect: '', level: 'unknown', next: '', need: '', c: now(), u: now() }, o)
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
  o.shareCfg = Object.assign(blank().shareCfg, o.shareCfg && typeof o.shareCfg === 'object' ? o.shareCfg : {});
  if (o.partner && typeof o.partner !== 'object') o.partner = null;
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
  /* パートナー共有の設定と、相手から受け取った内容：新しいほう。自分のID（me）は、どの端末でも同じになるよう小さいほう */
  const sa = a.shareCfg || {}, sb = b.shareCfg || {};
  out.shareCfg = { ...((sb.u || 0) > (sa.u || 0) ? sb : sa) }; out.shareCfg.me = sa.me && sb.me ? (sa.me < sb.me ? sa.me : sb.me) : (sa.me || sb.me || '');
  out.partner = ((b.partner || {}).u || 0) > ((a.partner || {}).u || 0) ? b.partner : (a.partner || b.partner || null);
  return migrate(out);
}

/* 写真IDをすべて集める（同期・書き出し・掃除で使う） */
export function photoIds(S) {
  const ids = new Set();
  for (const k of ['visions', 'lifestyle', 'spaces', 'wishes', 'clips', 'muses', 'goals', 'lifelog']) for (const r of S[k] || []) for (const p of r.photos || []) ids.add(p);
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
export const countAll = S => ({ visions: S.visions.length, lifestyle: S.lifestyle.length, spaces: S.spaces.length, wishes: S.wishes.length, clips: S.clips.length, goals: S.goals.length, current: S.current.length, skills: S.skills.length, costs: S.costs.length, muses: S.muses.length, scenarios: S.scenarios.length, lifelog: S.lifelog.length });
