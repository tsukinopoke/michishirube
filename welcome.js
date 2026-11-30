/* はじめての人の画面：保存先（Googleドライブ）→ 生まれた年 → はじめる */
import { curY } from '../util.js';
import { M } from '../store.js';
import { HERO, MARK, ico } from '../ui.js';
import { CLIENT_ID, syncState } from '../drive.js';
import { IOS } from '../util.js';

export function vWelcome() {
  const years = []; for (let y = curY() - 10; y >= curY() - 90; y--) years.push(y);
  const linked = M.linked && syncState !== 'off';
  return `<div class="welcome">
  <div class="w-hero">${HERO}<div class="w-mark">${MARK}<div><b>みちしるべ</b><small>MICHISHIRUBE</small></div></div></div>
  <div class="w-body">
  <h1>なりたい自分を描いて、<br>人生の計画にしていくアプリ</h1>
  <p class="lead">年齢ごとの理想像、理想の暮らし、住まいや欲しいもの、気になった写真や言葉。決まっていないことも、そのまま置いておけます。</p>
  <ol class="w-steps">
    <li class="${linked ? 'done' : ''}"><div><b>保存先をつなぐ</b><span>データはあなたのGoogleドライブに保存します。機種変更しても、端末が壊れても消えません。運営者には見えません。</span></div>
      ${linked ? `<span class="badge ok">${ico('check', 2)}つなぎました</span>` : `<button type="button" class="btn pri" data-act="connect" ${CLIENT_ID ? '' : 'disabled'}>Googleドライブにつなぐ</button>`}</li>
    <li><div><b>生まれた年</b><span>年齢と西暦を並べて表示するためだけに使います。あとからでも入れられます。</span></div>
      <select id="wBirth" aria-label="生まれた年"><option value="">あとで入れる</option>${years.map(y => `<option value="${y}">${y}年</option>`).join('')}</select></li>
  </ol>
  ${IOS ? `<p class="note">iPhoneは、Safariの共有ボタンから「ホーム画面に追加」して使うのがおすすめです。アプリのように開けて、データも消えにくくなります。</p>` : ''}
  <button type="button" class="btn pri big" data-act="start">はじめる</button>
  ${linked ? '' : `<p class="note warn">Googleドライブにつながずに始めると、データはこの端末のブラウザの中だけに保存されます。iPhoneのSafariでは、しばらく開かないと消えることがあります。あとから設定でつなげます。</p>`}
  ${CLIENT_ID ? '' : `<p class="note">（このページにはGoogleの設定がまだ入っていません。公開するときに config.js に入れます）</p>`}
  </div></div>`;
}
