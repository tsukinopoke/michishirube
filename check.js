/* 第3段階：人生の抜け漏れチェック（要件 8-4）。提案だけ出し、追加するかは本人が決める */
import { esc, curY } from './util.js';
import { S, list, setProfile } from './store.js';
import { ico, scene } from './ui.js';
import { goalYear, nowAge } from './plan.js';
import { relIssues } from './relations.js';
import { yearly, savingGoals, yen } from './money.js';

export function checks() {
  const out = []; const y0 = curY(); const a = nowAge();
  const gs = list('goals').filter(g => !['done', 'dropped'].includes(g.status)); const vs = list('visions');
  for (const g of gs) {
    const y = goalYear(g);
    if (y && y - y0 <= 2 && y >= y0 && (+g.progress || 0) < 30) out.push({ key: 'slow:' + g.id, lv: 'warn', title: '期限が近いのに準備が進んでいない', text: `「${g.title}」は${y}年の目標ですが、進み具合は${+g.progress || 0}%です。`, link: '#plan/goals', label: '目標を見る' });
    if (y && y < y0) out.push({ key: 'past:' + g.id, lv: 'warn', title: '時期が過ぎている', text: `「${g.title}」の時期（${y}年）が過ぎています。時期を見直すか、状態を変えますか？`, link: '#plan/goals', label: '目標を見る' });
  }
  for (const s of savingGoals()) if (s.g.status !== 'done' && s.y && s.y - y0 <= 3 && s.saved === 0) out.push({ key: 'fund:' + s.g.id, lv: 'warn', title: '資金の準備がまだ', text: `「${s.g.title}」に${yen(s.target)}かかる予定で、まだ準備額が0円です。毎月${yen(s.monthly)}ためると間に合います。`, link: '#money', label: 'お金の計画' });
  const bigGoalsNoCost = gs.filter(g => ['multi', 'deadline'].includes(g.type) && !g.cost && /住|家|車|留学|独立|起業|結婚|旅/.test(g.title));
  for (const g of bigGoalsNoCost.slice(0, 2)) out.push({ key: 'nocost:' + g.id, lv: 'info', title: '費用がまだ入っていない', text: `「${g.title}」は費用がかかりそうですが、まだ金額が入っていません。`, link: '#plan/goals', label: '目標を見る' });
  for (const r of yearly()) if (r.items.filter(x => x.big).length >= 2) out.push({ key: 'overlap:' + r.y, lv: 'warn', title: '大きな支出が同じ年に重なっている', text: `${r.y}年：${r.items.filter(x => x.big).map(x => `「${x.title}」`).join('')}（合計 ${yen(r.total)}）`, link: '#money', label: 'お金の計画' });
  for (const x of relIssues()) out.push({ key: 'rel:' + x.r.id, lv: 'warn', title: '計画の順番・組み合わせ', text: x.text, link: '#plan/map', label: '関連図を見る' });
  const hobbyCats = new Set(['hobby']);
  const hobbyGoals = gs.filter(g => hobbyCats.has(g.cat));
  if (gs.length >= 3 && (!hobbyGoals.length || hobbyGoals.every(g => !goalYear(g) || goalYear(g) - y0 > 5))) out.push({ key: 'hobby', lv: 'info', title: '趣味や経験が後回しになっている', text: '「趣味・経験」の目標が、近い5年のあいだにありません。楽しみの予定も年表に入れてみますか？', link: '#plan/goals', label: '目標をつくる', preset: { title: '', cat: 'hobby', status: 'idea' } });
  if (a != null && !vs.some(v => v.age != null && v.age >= 60)) out.push({ key: 'old', lv: 'info', title: '老後のことをまだ考えていない', text: '60歳より先の自分の理想像がありません。住まい・お金・健康など、ひとことだけでも描いてみますか？', link: '#ideal/visions', label: '理想像を描く' });
  if (!gs.some(g => g.cat === 'health') && !list('lifestyle').some(l => l.cats.includes('health'))) out.push({ key: 'health', lv: 'info', title: '健康のことがまだない', text: '「健康・身体」についての目標や理想が、まだありません。', link: '#plan/goals', label: '目標をつくる', preset: { title: '', cat: 'health', status: 'idea' } });
  if (!list('current').length && vs.length) out.push({ key: 'current', lv: 'info', title: 'いまの自分を書いていない', text: '理想とくらべるために、いまの自分を書いてみませんか？', link: '#analysis/now', label: '書く' });
  if (!S.profile.birthYear) out.push({ key: 'birth', lv: 'info', title: '生まれた年が入っていない', text: '入れると、年齢と西暦がそろい、期限の近さもわかるようになります。', link: '#settings', label: '入れる' });
  const dis = S.profile.dismissed || {};
  return { show: out.filter(x => !dis[x.key]), hidden: out.filter(x => dis[x.key]) };
}
export function vCheck() {
  const { show, hidden } = checks();
  return `<p class="muted small">気になるところを自動で探します。「目標にする」は、自分で必要だと思ったときだけ使ってください。「気にしない」で隠せます。</p>
  ${show.length ? `<div class="chklist">${show.map(x => `<section class="card chk-i ${x.lv}"><div><span class="badge ${x.lv === 'warn' ? 'warn' : 'dash'}">${esc(x.title)}</span><p>${esc(x.text)}</p></div><div class="btnrow"><a class="btn sm line" href="${x.link}">${esc(x.label)} →</a>${x.preset ? `<button type="button" class="btn sm" data-act="checkGoal" data-cat="${esc(x.preset.cat || '')}">${ico('plus', 2)}目標にする</button>` : ''}<button type="button" class="btn sm ghost" data-act="checkDismiss" data-key="${esc(x.key)}">気にしない</button></div></section>`).join('')}</div>`
    : `<div class="empty">${scene('sea', 'empty-art')}<h3>いまのところ、気になるところはありません</h3><p>目標や理想像を足していくと、また見つけます。</p></div>`}
  ${hidden.length ? `<details class="hist"><summary>気にしないにしたもの（${hidden.length}件）</summary><ul>${hidden.map(x => `<li>${esc(x.title)}：${esc(x.text)} <button type="button" class="lnk" data-act="checkUndo" data-key="${esc(x.key)}">もとに戻す</button></li>`).join('')}</ul></details>` : ''}`;
}
export function dismiss(key, on) { const d = { ...(S.profile.dismissed || {}) }; if (on) d[key] = Date.now(); else delete d[key]; setProfile({ dismissed: d }); }
