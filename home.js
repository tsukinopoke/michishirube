/* ホーム：人生全体の現在地（画面設計書 4章） */
import { esc, curY, fmtDay, yearAtAge, ageAt } from '../util.js';
import { S, M, list, get } from '../store.js';
import { ico, phImg, scene, ageScene, HERO } from '../ui.js';
import { LABEL } from './ideal.js';

const ageNow = () => { const by = S.profile.birthYear; if (!by) return null; const d = new Date(); let a = d.getFullYear() - by; if (S.profile.birthMonth && d.getMonth() + 1 < S.profile.birthMonth) a--; return a; };
const title = v => v.title || (v.age != null ? v.age + '歳の自分' : (v.when || 'いつか') + 'の自分');
const head = (kick, h, href, more = 'すべて見る') => `<div class="c-head"><div><div class="kick">${kick}</div><h2>${h}</h2></div>${href ? `<a class="more" href="${href}">${more} →</a>` : ''}</div>`;

export function vHome() {
  const a = ageNow(); const vs = list('visions'); const clips = list('clips');
  const next = vs.filter(v => v.age != null && a != null && v.age > a).sort((x, y) => x.age - y.age)[0];
  const heroTxt = a != null
    ? `<div class="hero-age"><span class="num-d">${a}</span><small>歳</small></div><div class="hero-sub">${next ? `${next.age}歳の自分まで あと${next.age - a}年` : '次の年齢の理想像を描いてみる'}<br><span>${curY()}年</span></div>`
    : `<div class="hero-sub big">${curY()}年</div><a class="btn sm glassy" href="#settings">生まれた年を入れると、年齢と年表が出ます</a>`;
  const hero = `<section class="hero" aria-label="いまの自分">${S.profile.heroPhoto ? phImg(S.profile.heroPhoto, '', 'hero-img') : HERO}<div class="hero-fade"></div><div class="hero-in"><div class="kick">Now</div><div class="hero-row">${heroTxt}</div></div><button type="button" class="btn sm glassy hero-btn" data-act="heroPhoto">${ico('photo')}写真を変える</button></section>`;

  /* 理想の人生 */
  const board = (S.boards[0] || { items: [] }).items.map(id => get('clips', id)).filter(c => c && c.photos[0]);
  const pols = board.slice(0, 4);
  const fallback = ['window', 'dawn', 'mountain', 'desk'];
  const polHTML = [0, 1, 2, 3].map(i => `<div class="pol pol${i}">${pols[i] ? phImg(pols[i].photos[0], '') : scene(fallback[i])}</div>`).join('');
  const st = S.profile.statement;
  const vals = list('lifestyle').filter(x => x.kind === 'value').slice(0, 4);
  const ideal = `<section class="card c-ideal" aria-labelledby="h-ideal"><div class="c-ideal-txt">${head('Ideal life', '<span id="h-ideal">理想の人生</span>')}
    ${st ? `<p class="statement">${esc(st)}</p>` : `<p class="statement empty-st">どんな人生にしたい？ ひとことで書いておくと、ここに出ます。</p>`}
    ${vals.length ? `<div class="chips">${vals.map(v => `<span class="chip">${esc(v.title)}</span>`).join('')}</div>` : ''}
    <div class="btnrow"><button type="button" class="btn line" data-act="editStatement">${ico('edit')}${st ? 'ひとことを直す' : 'ひとことを書く'}</button><a class="btn ghost" href="#ideal/visions">理想を描く →</a></div></div>
    <div class="pols" role="img" aria-label="イメージボードの写真">${polHTML}</div></section>`;

  /* 目標の進捗（第1段階では準備中） */
  const goals = `<section class="card c-goals" aria-labelledby="h-goal">${head('Goals', '<span id="h-goal">目標の進捗</span>')}
    <div class="soon-box"><svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true"><circle cx="60" cy="60" r="46" fill="none" stroke="#ECE9F0" stroke-width="10"/><circle cx="60" cy="60" r="46" fill="none" stroke="#CFC8D8" stroke-width="10" stroke-dasharray="4 8"/></svg>
    <div><p>理想像から、目標をつくれるようになります。</p><span class="badge dash">次の段階で使えます</span></div></div>
    <p class="muted small">今は「理想を描く」で、なりたい自分を書きためておく段階です。</p></section>`;

  /* 年表（理想像の年齢から作る） */
  const tl = vs.filter(v => v.age != null).sort((x, y) => x.age - y.age);
  const some = vs.filter(v => v.age == null);
  const cols = [];
  if (a != null && !tl.find(v => v.age === a)) cols.push({ now: true, age: a });
  for (const v of tl) cols.push({ v, age: v.age });
  cols.sort((x, y) => x.age - y.age);
  const show = cols.slice(0, 6);
  if (some.length) show.push({ v: some[0], some: true, more: some.length - 1 });
  const by = S.profile.birthYear;
  const tlHTML = show.length ? `<div class="tl" style="--n:${show.length + 1}"><div class="tl-line"></div>${show.map(c => {
    const isNow = c.now || (a != null && c.age === a);
    const img = c.v && c.v.photos[0] ? phImg(c.v.photos[0], '') : scene(c.some ? 'aurora' : ageScene(c.age));
    const inner = `<div class="tl-th ${isNow ? 'now' : ''}">${img}</div>
      <div class="tl-age">${c.some ? '<b>いつか</b>' : `<span class="num-m">${c.age}</span><small>歳</small>`}</div>
      <div class="tl-y ${isNow ? 'is-now' : ''}">${c.some ? '時期未定' : `${yearAtAge(by, c.age) || ''}${isNow ? '・今' : ''}`}</div>
      <div class="tl-t">${c.v ? esc(title(c.v)) : 'いまの自分'}${c.more ? `<br><span class="muted">ほか${c.more}件</span>` : ''}</div>`;
    return c.v ? `<a class="tl-c" href="#ideal/visions" data-act="edit" data-col="visions" data-id="${esc(c.v.id)}">${inner}</a>` : `<div class="tl-c">${inner}</div>`;
  }).join('')}<button type="button" class="tl-c" data-act="new" data-col="visions"><div class="tl-th add">${ico('plus', 1.5)}</div><div class="tl-age"><b>追加</b></div><div class="tl-y">理想像</div><div class="tl-t muted">何歳の自分を描く？</div></button></div>`
    : `<div class="tl-empty">${scene('sprout', 'tl-empty-art')}<div><p>30歳、40歳、60歳…と、なりたい自分を描くと、ここが年表になります。</p><button type="button" class="btn pri" data-act="new" data-col="visions">${ico('plus', 2)}理想像を描く</button></div></div>`;
  const timeline = `<section class="card c-tl" aria-labelledby="h-tl">${head('Timeline', '<span id="h-tl">人生の年表</span>', '#ideal/visions', '理想像をひらく')}${tlHTML}</section>`;

  /* ギャップ・お金（後の段階）・イメージボード */
  const gap = `<section class="card c-mini" aria-labelledby="h-gap">${head('Gap', '<span id="h-gap">理想と現状のギャップ</span>')}<div class="mini-empty">${scene('mountain', 'mini-art')}<p>「いまの自分」を登録すると、理想とのちがいがここに並びます。</p><span class="badge dash">次の段階で使えます</span></div></section>`;
  const wishes = list('wishes').filter(w => ['want', 'thinking'].includes(w.status));
  const wsum = wishes.reduce((s, w) => s + (+w.price || 0), 0);
  const money = `<section class="card c-mini" aria-labelledby="h-money">${head('Money', '<span id="h-money">必要な資金</span>', wishes.length ? '#ideal/wishes' : '', '欲しいもの')}${wishes.length ? `<div class="small muted">欲しいもの・検討中（${wishes.length}件）の合計</div><div class="money"><small>¥</small><span class="num-m">${wsum.toLocaleString('ja-JP')}</span></div><p class="muted small">目標ごとの資金計画と毎月の積立は、次の段階で計算できるようになります。</p>` : `<div class="mini-empty">${scene('desk', 'mini-art')}<p>欲しいものに値段を入れると、ここに合計が出ます。</p></div>`}</section>`;
  const bitems = (S.boards[0] || { items: [] }).items.map(id => get('clips', id)).filter(Boolean).slice(0, 5);
  const mood = `<section class="card c-mini" aria-labelledby="h-mood">${head('Moodboard', '<span id="h-mood">イメージボード</span>', '#ideal/board')}<div class="mgrid">${bitems.map(c => `<a href="#ideal/board" class="mg">${c.photos[0] ? phImg(c.photos[0], c.title) : `<span class="mg-t">${esc((c.title || c.text || '').slice(0, 24))}</span>`}</a>`).join('')}<button type="button" class="mg add" data-act="new" data-col="clips" data-type="photo">${ico('plus', 1.5)}<span>追加</span></button></div></section>`;

  /* 次に考えるとよいこと・最近の変更 */
  const tips = [];
  if (!M.linked) tips.push(['warn', '保存先', 'Googleドライブにまだつないでいません。この端末だけに保存されています。', '#settings', 'つなぐ']);
  if (!S.profile.birthYear) tips.push(['dash', 'はじめに', '生まれた年を入れると、年齢と西暦が年表に並びます。', '#settings', '入れる']);
  if (!vs.length) tips.push(['dash', '未検討', 'まだ理想像がありません。まずはひとつ、なりたい年齢の自分を。', '#ideal/visions', '描く']);
  const usedCats = new Set(list('lifestyle').flatMap(x => x.cats).concat(clips.flatMap(c => c.cats)));
  const untouched = list('cats').filter(c => !c.hidden && c.id !== 'other' && !usedCats.has(c.id));
  if (vs.length && untouched.length) tips.push(['dash', '未検討', `「${untouched.slice(0, 2).map(c => c.name).join('」「')}」${untouched.length > 2 ? 'など' : ''}は、まだ何も書いていません。`, '#ideal/life', '書く']);
  if (a != null && vs.length && !vs.some(v => v.age != null && v.age >= 60)) tips.push(['dash', '未検討', '60歳より先の自分は、まだ描いていません。', '#ideal/visions', '描く']);
  const nextBox = `<section class="paper c-next" aria-labelledby="h-next"><h2 id="h-next">次に考えるとよいこと</h2>${tips.length ? `<div class="tips">${tips.slice(0, 3).map(([k, b, t, h, l]) => `<div class="tip"><span class="badge ${k}">${b}</span><p>${esc(t)}</p><a class="more" href="${h}">${l} →</a></div>`).join('')}</div>` : '<p class="muted">いまのところ、気になるところはありません。</p>'}</section>`;
  const recent = [];
  for (const col of ['visions', 'lifestyle', 'spaces', 'wishes', 'clips']) for (const r of list(col)) recent.push({ col, r });
  recent.sort((x, y) => (y.r.u || 0) - (x.r.u || 0));
  const recentBox = `<section class="card c-recent" aria-labelledby="h-recent"><h2 id="h-recent">最近の変更・記録</h2>${recent.length ? `<ul>${recent.slice(0, 4).map(({ col, r }) => `<li><time>${fmtDay(r.u)}</time><span>${esc(LABEL[col])}「${esc((r.title || r.name || (col === 'visions' ? title(r) : '') || r.text || '').slice(0, 24) || '（名前なし）')}」を${r.hist && r.hist.length ? '更新' : '追加'}</span></li>`).join('')}</ul>` : '<p class="muted">まだ記録がありません。</p>'}</section>`;

  return `<div class="page home">${hero}
  <div class="g-75">${ideal}${goals}</div>
  ${timeline}
  <div class="g-3">${gap}${money}${mood}</div>
  <div class="g-75">${nextBox}${recentBox}</div></div>`;
}
