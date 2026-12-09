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
  const by = S.profile.birthYear, bm = S.profile.birthMonth || 1;
  const st = S.profile.statement;
  const vAge = vs.filter(v => v.age != null && v.state !== 'past').sort((x, y) => x.age - y.age);
  const next = a != null ? vAge.find(v => v.age > a) : null;

  /* いちばん上：空の背景（自分の写真にもできる）と「未来まで あと何日」 */
  let count = '';
  if (next && by) {
    const d = new Date(by + next.age, bm - 1, 1); const days = Math.max(0, Math.ceil((d - new Date()) / 864e5));
    count = `<div><div class="k">${ico('ideal')}${esc(title(next))}まで</div><div class="d-days">あと<b>${days.toLocaleString('ja-JP')}</b>日<small>（${d.getFullYear()}年${d.getMonth() + 1}月ごろ・${next.age}歳）</small></div></div>`;
  } else if (a != null) count = `<div><div class="k">${ico('ideal')}いまの自分</div><div class="d-days"><b>${a}</b>歳<small>${curY()}年</small></div></div>`;
  else count = `<div><div class="k">${ico('ideal')}${curY()}年</div><a class="h-link" href="#settings">生まれた年を入れると、未来までの日数が出ます →</a></div>`;
  const sparks = [[12, 18], [30, 10], [46, 26], [64, 8], [88, 20], [94, 52], [72, 40]].map(([x, y], i) => i % 3 === 0 ? `<b style="left:${x}%;top:${y}%">✦</b>` : `<i style="left:${x}%;top:${y}%"></i>`).join('');
  const hero = `<section class="d-hero" aria-label="いまの自分"><div class="d-bg">${S.profile.heroPhoto ? phImg(S.profile.heroPhoto, '') : `<div class="d-sky">${sparks}</div>`}</div>
    <button type="button" class="d-photo" data-act="heroPhoto">${ico('photo')}${S.profile.heroPhoto ? '背景を変える' : '背景に写真を置く'}</button>
    <div class="d-count">${count}<div class="d-st">${st ? `“${esc(st)}”` : '<span class="muted">どんな人生にしたい？ ひとことで書いておけます。</span>'}<button type="button" class="h-link" data-act="editStatement">${ico('edit')}${st ? '直す' : '書く'}</button></div></div></section>`;

  /* 人生タイムライン：いま → 年齢別の理想像 */
  const pts = [];
  if (a != null) pts.push({ age: a, now: true, t: '現在', ph: S.profile.heroPhoto, k: 'dawn' });
  const kinds = ['window', 'desk', 'house', 'sea', 'mountain', 'aurora', 'sprout'];
  vAge.forEach((v, i) => { if (a == null || v.age > a) pts.push({ age: v.age, t: v.title || v.summary || '', ph: v.photos[0], v, k: kinds[i % kinds.length] }); });
  const some = vs.filter(v => v.age == null && v.state !== 'past');
  if (some.length) pts.push({ some: true, t: some[0].title || 'いつかの自分', ph: some[0].photos[0], v: some[0], k: 'aurora' });
  const tl = `<section class="card d-tl" aria-labelledby="h-tl"><div class="h-row"><h2 id="h-tl">${ico('plan')}人生タイムライン</h2><a class="h-more" href="#plan/timeline">すべて見る →</a></div>
    ${pts.length > 1 || (pts.length && !pts[0].now) ? `<div class="d-tlw tlm"><div class="d-tlr">${pts.map(p => `<a class="d-tp ${p.now ? 'now' : ''}" href="${p.v ? '#ideal/visions' : '#plan/timeline'}"><span class="a">${p.some ? 'いつか' : `${p.age}<small>歳</small>`}</span><span class="t">${esc(p.t)}</span><span class="p">${p.ph ? phImg(p.ph, '') : scene(p.k)}</span><span class="y">${p.now ? '今' : p.some ? '' : (yearAtAge(by, p.age) || '')}</span></a>`).join('')}</div></div>`
      : `<p class="muted small">30歳、40歳、60歳…と、なりたい自分を描くと、ここが年表になります。</p><button type="button" class="btn sm" data-act="new" data-col="visions">${ico('plus', 2)}理想像を描く</button>`}</section>`;

  /* 次の一歩（チェックで達成） */
  const gl = list('goals').filter(g => g.status !== 'dropped');
  const ord = { doing: 0, todo: 1, idea: 2, hold: 3 };
  const topG = gl.filter(g => g.status !== 'done').sort((x, y) => (ord[x.status] - ord[y.status]) || (goalYear(x) ?? 9999) - (goalYear(y) ?? 9999)).slice(0, 5);
  const todo = `<section class="card d-todo c-goals" aria-labelledby="h-goal"><div class="h-row"><h2 id="h-goal">${ico('check')}次の一歩</h2><a class="h-more" href="#plan/goals">すべて見る →</a></div>
    ${topG.length ? `<ul class="d-list">${topG.map(g => `<li><button type="button" class="d-chk" data-act="goalDone" data-id="${esc(g.id)}" aria-label="「${esc(g.title)}」を達成にする"></button><button type="button" class="tx" data-act="edit" data-col="goals" data-id="${esc(g.id)}">${esc(g.title)}</button><small>${esc(whenLabel(g))}</small></li>`).join('')}</ul>`
      : '<p class="muted small">理想に近づくためにやることを、目標にしておけます。</p>'}
    <button type="button" class="btn pri sm" data-act="new" data-col="goals">${ico('plus', 2)}目標を追加</button></section>`;

  /* 人生のカテゴリー（相関図ふう） */
  const cnt = {};
  const bump = id => { if (id) cnt[id] = (cnt[id] || 0) + 1; };
  gl.forEach(g => bump(g.cat)); list('lifestyle').forEach(x => (x.cats || []).forEach(bump)); list('muses').forEach(x => (x.cats || []).forEach(bump)); clips.forEach(x => (x.cats || []).forEach(bump));
  let cats = list('cats').filter(c => !c.hidden).map(c => ({ c, n: cnt[c.id] || 0 })).sort((x, y) => y.n - x.n || x.c.order - y.c.order).slice(0, 5);
  const pos = [[50, 12], [88, 36], [76, 84], [24, 84], [12, 36]];
  const rad = `<section class="card d-cat" aria-labelledby="h-cat"><div class="h-row"><h2 id="h-cat">${ico('heart')}人生のカテゴリー</h2><a class="h-more" href="#ideal/life">くわしく →</a></div>
    <div class="d-rad"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${cats.map((x, i) => `<line x1="50" y1="50" x2="${pos[i][0]}" y2="${pos[i][1]}" stroke="var(--pink)" stroke-width=".5" stroke-dasharray="1.5 1.5"/>`).join('')}</svg>
    <div class="d-me">理想の<br>わたし</div>${cats.map((x, i) => `<a class="d-node" href="#ideal/life" style="left:${pos[i][0]}%;top:${pos[i][1]}%"><span>${esc(x.c.name)}<b>${x.n}</b></span></a>`).join('')}</div></section>`;

  /* イメージボード */
  const bitems = [...(S.boards[0] || { items: [] }).items.map(id => get('clips', id)).filter(c => c && c.photos[0]).map(c => c.photos[0]), ...clips.filter(c => c.photos[0]).map(c => c.photos[0]), ...vs.filter(v => v.photos[0]).map(v => v.photos[0])];
  const uniq = [...new Set(bitems)].slice(0, 5);
  const fb = ['window', 'sea', 'aurora', 'house', 'dawn'];
  const mood = `<section class="card d-board" aria-labelledby="h-mood"><div class="h-row"><h2 id="h-mood">${ico('photo')}イメージボード</h2><a class="h-more" href="#ideal/board">くわしく →</a></div>
    <div class="d-mood mgrid">${[0, 1, 2, 3, 4].map(i => `<a href="#ideal/board" class="mg">${uniq[i] ? phImg(uniq[i], '') : scene(fb[i])}</a>`).join('')}</div>
    ${uniq.length ? '' : '<p class="muted small" style="margin:8px 0 0">好きな写真を「保存したもの」に入れると、ここに並びます。</p>'}</section>`;

  /* 人生の進捗 */
  const prog = g => g.status === 'done' ? 100 : (+g.progress || 0);
  const all = gl.length ? Math.round(gl.reduce((t, g) => t + prog(g), 0) / gl.length) : 0;
  const byCat = list('cats').filter(c => !c.hidden).map(c => { const xs = gl.filter(g => g.cat === c.id); return { c, n: xs.length, p: xs.length ? Math.round(xs.reduce((t, g) => t + prog(g), 0) / xs.length) : 0 }; }).filter(x => x.n).sort((x, y) => y.n - x.n).slice(0, 5);
  const ng = gl.filter(g => g.status !== 'done' && goalYear(g) != null).sort((x, y) => goalYear(x) - goalYear(y))[0];
  const C = 2 * Math.PI * 46;
  const pr = `<section class="card d-prog" aria-labelledby="h-pr"><div class="h-row"><h2 id="h-pr">${ico('analysis')}人生の進捗</h2><a class="h-more" href="#plan/goals">すべて見る →</a></div>
    ${gl.length ? `<div class="d-pr"><div class="d-ring" role="img" aria-label="全体の進み具合 ${all}%"><svg viewBox="0 0 110 110"><circle cx="55" cy="55" r="46" fill="none" stroke="var(--mist)" stroke-width="9"/><circle cx="55" cy="55" r="46" fill="none" stroke="url(#dpg)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(C * all / 100).toFixed(1)} ${C.toFixed(1)}"/><defs><linearGradient id="dpg"><stop offset="0" stop-color="var(--plum2)"/><stop offset="1" stop-color="var(--lgB)"/></linearGradient></defs></svg><div><b>${all}%</b><small>全体の進み具合</small></div></div>
    <ul class="d-cats">${byCat.map(x => `<li><i></i>${esc(x.c.name)}<b>${x.p}%</b></li>`).join('') || '<li class="muted">目標にカテゴリーを入れると、ここに出ます</li>'}</ul></div>` : '<p class="muted small">目標をつくると、進み具合がここに出ます。</p>'}
    ${ng ? `<a class="d-next" href="#plan/goals">${ico('check')}<span><small>次の目標</small>${esc(whenLabel(ng))}までに「${esc(ng.title)}」</span></a>` : ''}</section>`;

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
  const nextBox = tips.length ? `<section class="card c-next d-tips" aria-labelledby="h-next"><h2 id="h-next" class="sr">お知らせ</h2><ul class="h-tips">${tips.slice(0, 3).map(([k, b, t, h, l]) => `<li><span class="badge ${k}">${b}</span><p>${esc(t)}</p><a href="${h}">${esc(l)} →</a></li>`).join('')}</ul></section>` : '';

  return `<div class="page home dream">${hero}<div class="d-grid">${tl}${todo}${rad}${mood}${pr}</div>${nextBox}</div>`;
}


