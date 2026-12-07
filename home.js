/* ホーム：人生全体の現在地（画面設計書 4章） */
import { doneInM100 as m1Done } from './my100.js';
import { CONFLICTS } from './conflicts.js';
import { esc, curY, fmtDay, yearAtAge, ageAt } from './util.js';
import { S, M, list, get } from './store.js';
import { ico, phImg, scene, ageScene, HERO } from './ui.js';
import { LABEL } from './ideal.js';
import { whenLabel, goalYear } from './plan.js';
import { pickVision, gapRows } from './analysis.js';
import { relIssues } from './relations.js';
import { moneySummary, yen as yen2 } from './money.js';
import { GOAL_ST } from './model.js';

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

  /* 目標の進捗 */
  const gl = list('goals').filter(g => g.status !== 'dropped');
  const cnt = k => gl.filter(g => g.status === k).length;
  const segs = [['done', '#4A7661'], ['doing', '#7E6C96'], ['todo', '#B7ACCE'], ['idea', '#CFC8D8'], ['hold', '#E4E2EA']];
  const C = 289; let off = 0;
  const arcs = gl.length ? segs.map(([k, col]) => { const n = cnt(k); if (!n) return ''; const len = C * n / gl.length; const el = `<circle cx="60" cy="60" r="46" fill="none" stroke="${col}" stroke-width="10" stroke-dasharray="${Math.max(0, len - 2).toFixed(1)} ${C}" stroke-dashoffset="${(-off).toFixed(1)}" transform="rotate(-90 60 60)"/>`; off += len; return el; }).join('') : '';
  const topG = [...gl].filter(g => g.status !== 'done').sort((x, y) => ({ doing: 0, todo: 1, idea: 2, hold: 3 }[x.status] - { doing: 0, todo: 1, idea: 2, hold: 3 }[y.status]) || (goalYear(x) ?? 99999) - (goalYear(y) ?? 99999)).slice(0, 4);
  const goals = gl.length ? `<section class="card c-goals" aria-labelledby="h-goal">${head('Goals', '<span id="h-goal">目標の進捗</span>', '#plan/goals')}
    <div class="ring-row"><div class="ring"><svg viewBox="0 0 120 120" width="112" height="112" aria-hidden="true"><circle cx="60" cy="60" r="46" fill="none" stroke="#ECE9F0" stroke-width="10"/>${arcs}</svg><div class="ring-c"><span class="num-m">${gl.length}</span><small>件の目標</small></div></div>
    <ul class="legend">${segs.map(([k, col]) => `<li><i style="background:${col}"></i>${GOAL_ST[k]} ${cnt(k)}</li>`).join('')}</ul></div>
    <ul class="glite">${topG.map(g => `<li><button type="button" data-act="edit" data-col="goals" data-id="${esc(g.id)}"><span class="gl-st s-${g.status}"></span><span class="gl-t">${esc(g.title)}</span><small>${esc(whenLabel(g))}</small></button></li>`).join('')}</ul></section>`
    : `<section class="card c-goals" aria-labelledby="h-goal">${head('Goals', '<span id="h-goal">目標の進捗</span>')}
    <div class="soon-box"><svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true"><circle cx="60" cy="60" r="46" fill="none" stroke="#ECE9F0" stroke-width="10"/><circle cx="60" cy="60" r="46" fill="none" stroke="#CFC8D8" stroke-width="10" stroke-dasharray="4 8"/></svg>
    <div><p>理想像を見ながら、そのためにやることを目標にします。時期が決まっていなくても大丈夫です。</p><button type="button" class="btn pri sm" data-act="new" data-col="goals">${ico('plus', 2)}目標をつくる</button></div></div></section>`;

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
  const gv = pickVision();
  const grs = gv ? gapRows(gv).filter(r => r.ideal) : [];
  const gap = `<section class="card c-mini" aria-labelledby="h-gap">${head('Gap', '<span id="h-gap">理想と現状のギャップ</span>', gv ? '#analysis/compare/' + encodeURIComponent(gv.id) : '', 'くらべる')}${grs.length
    ? `<div class="small muted">${esc(gv.title || (gv.age != null ? gv.age + '歳の自分' : 'いつかの自分'))} と いま</div><ul class="gaplite">${grs.slice(0, 3).map(r => `<li><span class="muted">${esc(r.n)}</span><span>${esc(r.ideal.slice(0, 22))}</span><span class="gap-now">${r.now.length ? '← ' + esc(r.now[0].text.slice(0, 18)) : '← <em>いまをまだ書いていない</em>'}</span></li>`).join('')}</ul><a class="btn sm line" href="#analysis/compare/${encodeURIComponent(gv.id)}">理想とくらべる →</a>`
    : `<div class="mini-empty">${scene('mountain', 'mini-art')}<p>理想像の「くわしく」と「いまの自分」を書くと、ちがいがここに並びます。</p><a class="btn sm line" href="#analysis/now">いまの自分を書く</a></div>`}</section>`;
  const ms = moneySummary();
  const wishes = list('wishes').filter(w => ['want', 'thinking'].includes(w.status));
  const wsum = wishes.reduce((s, w) => s + (+w.price || 0), 0);
  const money = `<section class="card c-mini" aria-labelledby="h-money">${head('Money', '<span id="h-money">必要な資金</span>', '#money', 'お金の計画')}${ms.target
    ? `<div class="small muted">準備済み / 目標に必要な資金（${ms.sg.length}件）</div><div class="money"><small>¥</small><span class="num-m">${ms.saved.toLocaleString('ja-JP')}</span><span class="small muted">/ ${ms.target.toLocaleString('ja-JP')}</span></div><div class="bar"><i style="width:${ms.rate}%"></i></div><div class="mline"><span>毎月の必要積立</span><b>${yen2(ms.monthlySave)}</b></div>${ms.monthlyRun ? `<div class="mline"><span>毎月の継続費用</span><b>${yen2(ms.monthlyRun)}</b></div>` : ''}`
    : wishes.length ? `<div class="small muted">欲しいもの・検討中（${wishes.length}件）の合計</div><div class="money"><small>¥</small><span class="num-m">${wsum.toLocaleString('ja-JP')}</span></div><p class="muted small">目標に費用を入れると、毎月の積立を計算します。</p>`
    : `<div class="mini-empty">${scene('desk', 'mini-art')}<p>目標に費用を入れると、準備の進み具合と毎月の積立がここに出ます。</p></div>`}</section>`;
  const bitems = (S.boards[0] || { items: [] }).items.map(id => get('clips', id)).filter(Boolean).slice(0, 5);
  const mood = `<section class="card c-mini" aria-labelledby="h-mood">${head('Moodboard', '<span id="h-mood">イメージボード</span>', '#ideal/board')}<div class="mgrid">${bitems.map(c => `<a href="#ideal/board" class="mg">${c.photos[0] ? phImg(c.photos[0], c.title) : `<span class="mg-t">${esc((c.title || c.text || '').slice(0, 24))}</span>`}</a>`).join('')}<button type="button" class="mg add" data-act="new" data-col="clips" data-type="photo">${ico('plus', 1.5)}<span>追加</span></button></div></section>`;

  /* 次に考えるとよいこと・最近の変更 */
  const tips = [];
  if (S.partner && !S.partner.first && (S.partner.changed.length || S.partner.removed)) tips.push(['ok', 'パートナー', `${S.partner.name || 'パートナー'}さんの共有が変わりました。`, '#partner/compare', '見る']);
  if (m1Done().length) tips.push(['ok', 'My100', `My100で「できた」になった目標が${m1Done().length}件あります。`, '#plan/my100', '反映する']);
  if (CONFLICTS.length) tips.push(['warn', '同期', `ほかの端末と食いちがった変更が${CONFLICTS.length}件あります。どちらを残すか見比べられます。`, '#settings', '見比べる']);
  if (!M.linked) tips.push(['warn', '保存先', 'Googleドライブにまだつないでいません。この端末だけに保存されています。', '#settings', 'つなぐ']);
  if (!S.profile.birthYear) tips.push(['dash', 'はじめに', '生まれた年を入れると、年齢と西暦が年表に並びます。', '#settings', '入れる']);
  if (!vs.length) tips.push(['dash', '未検討', 'まだ理想像がありません。まずはひとつ、なりたい年齢の自分を。', '#ideal/visions', '描く']);
  const usedCats = new Set(list('lifestyle').flatMap(x => x.cats).concat(clips.flatMap(c => c.cats)));
  const untouched = list('cats').filter(c => !c.hidden && c.id !== 'other' && !usedCats.has(c.id));
  if (vs.length && untouched.length) tips.push(['dash', '未検討', `「${untouched.slice(0, 2).map(c => c.name).join('」「')}」${untouched.length > 2 ? 'など' : ''}は、まだ何も書いていません。`, '#ideal/life', '書く']);
  if (a != null && vs.length && !vs.some(v => v.age != null && v.age >= 60)) tips.push(['dash', '未検討', '60歳より先の自分は、まだ描いていません。', '#ideal/visions', '描く']);
  if (vs.length && !list('goals').length) tips.splice(1, 0, ['dash', '次の一歩', '理想像ができたら、そのためにやることを目標にしてみましょう。', '#plan/goals', '目標をつくる']);
  if (list('goals').length && !list('current').length) tips.push(['dash', '未検討', 'いまの自分をまだ書いていません。理想とのちがいを見るのに使います。', '#analysis/now', '書く']);
  const yNow = curY();
  const soon = list('goals').filter(g => ['todo', 'doing', 'idea'].includes(g.status) && goalYear(g) && goalYear(g) - yNow <= 1 && goalYear(g) >= yNow);
  if (soon.length) tips.unshift(['warn', '期限が近い', `「${soon[0].title}」は${goalYear(soon[0])}年の目標です${soon[0].status === 'idea' ? '。まだ検討中のままです' : `。いま${soon[0].progress || 0}%`}。${soon.length > 1 ? `ほか${soon.length - 1}件` : ''}`, '#plan/timeline', '年表を見る']);
  const iss = relIssues();
  if (iss.length) tips.unshift(['warn', '他の目標への影響', iss[0].text + (iss.length > 1 ? `（ほか${iss.length - 1}件）` : ''), '#plan/map', '関連図を見る']);
  const nextBox = `<section class="paper c-next" aria-labelledby="h-next"><h2 id="h-next">次に考えるとよいこと</h2>${tips.length ? `<div class="tips">${tips.slice(0, 3).map(([k, b, t, h, l]) => `<div class="tip"><span class="badge ${k}">${b}</span><p>${esc(t)}</p><a class="more" href="${h}">${l} →</a></div>`).join('')}</div>` : '<p class="muted">いまのところ、気になるところはありません。</p>'}</section>`;
  const recent = [];
  for (const col of ['visions', 'lifestyle', 'spaces', 'wishes', 'clips', 'goals', 'current']) for (const r of list(col)) recent.push({ col, r });
  recent.sort((x, y) => (y.r.u || 0) - (x.r.u || 0));
  const recentBox = `<section class="card c-recent" aria-labelledby="h-recent"><h2 id="h-recent">最近の変更・記録</h2>${recent.length ? `<ul>${recent.slice(0, 4).map(({ col, r }) => `<li><time>${fmtDay(r.u)}</time><span>${esc(LABEL[col])}「${esc((r.title || r.name || (col === 'visions' ? title(r) : '') || r.text || '').slice(0, 24) || '（名前なし）')}」を${r.hist && r.hist.length ? '更新' : '追加'}</span></li>`).join('')}</ul>` : '<p class="muted">まだ記録がありません。</p>'}</section>`;

  return `<div class="page home">${hero}
  <div class="g-75">${ideal}${goals}</div>
  ${timeline}
  <div class="g-3">${gap}${money}${mood}</div>
  <div class="g-75">${nextBox}${recentBox}</div></div>`;
}
