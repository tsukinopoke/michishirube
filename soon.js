/* まだ作っていない画面（どの段階で使えるようになるかを案内する） */
import { scene, ico } from '../ui.js';
import { NAV } from './nav.js';

const SOON = {
  plan: ['Life plan', '人生設計', 'house', '目標・年表・関連図・シナリオをここで管理します。', ['目標の登録（未定・保留もOK）と、目標どうしのつながり', '年齢と西暦の年表、出来事を基準にした時期（「結婚後」など）', '目標を変えたときに、ほかへの影響を確認する', '「会社員を続ける／独立する」などの選択肢の比較'], '第1〜2段階の続き'],
  analysis: ['Analysis', '現状分析', 'mountain', 'いまの自分を登録して、理想とのちがいを見ます。', ['いまの仕事・資格・スキル・習慣の登録', '理想との差と、次の一歩', '抜け漏れチェック（期限が近い、支出が重なる など）', '取りたい資格・身につけたいことの計画'], '第3段階'],
  money: ['Money', 'お金の計画', 'desk', '理想に必要なお金と、毎月の積立を計算します。', ['目標ごとの必要資金と準備できた額', '残りの月数から、毎月の積立額を計算', '大きな支出が重なる年の確認', 'パートナーとの分担'], '第3段階'],
  log: ['Life log', '記録・振り返り', 'window', '実際にやったこと、考えが変わったことを残します。', ['できたこと・行った場所・写真と感想', '考え方が変わったことと、その理由', 'My100の「できた」を取り込む（連携）'], '第4段階'],
  partner: ['Partner', 'パートナー', 'sea', '自分で選んだものだけを、パートナーと見せ合います。', ['最初はすべて「自分だけ」', '共有する項目を選ぶ・いつでも解除', 'おたがいの理想の比較と、話し合ったことの記録'], '第7段階'],
  ai: ['AI', 'AI相談', 'aurora', 'ChatGPT・Claude・Geminiに貼る相談文を作り、答えを確認してから取り込みます。', ['相談したいテーマを入れると、相談文を作る', '送る情報の範囲を自分で選ぶ', 'AIの答えは、追加・変更・削除を1件ずつ確認してから反映'], '第6段階']
};
export function vSoon(k) {
  const s = SOON[k]; if (!s) return '';
  const [kick, h, sc, lead, items, when] = s;
  return `<div class="page"><header class="phead"><div><div class="kick">${kick}</div><h1>${h}</h1></div></header>
  <section class="card soon">${scene(sc, 'soon-art')}<div><span class="badge dash">${when}で使えるようになります</span><p class="lead">${lead}</p><ul class="soonlist">${items.map(i => `<li>${i}</li>`).join('')}</ul><a class="btn pri" href="#ideal/visions">いまは「理想を描く」から →</a></div></section></div>`;
}
export function vMore() {
  const items = NAV.filter(n => n.more);
  return `<div class="page"><header class="phead"><div><div class="kick">More</div><h1>その他</h1></div></header><div class="morelist">${items.map(n => `<a class="card moreitem" href="#${n.id}">${ico(n.icon)}<span>${n.label}</span><i aria-hidden="true">→</i></a>`).join('')}</div></div>`;
}
