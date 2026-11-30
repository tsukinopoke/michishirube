/* データ管理・設定：Googleドライブ・バックアップ・読み込み・プロフィール・カテゴリー */
import { esc, curY, fmtFull } from '../util.js';
import { S, M, list } from '../store.js';
import { ico } from '../ui.js';
import { syncState, CLIENT_ID, FOLDER } from '../drive.js';
import { countAll } from '../model.js';

export const VERSION = '0.1.0';
export const SYNC_SHORT = { off: 'ドライブ未接続', need: 'ログインし直す', busy: '同期中…', ok: '同期済み', err: '同期エラー', wait: '未同期あり' };
export const SYNC_TEXT = { off: 'Googleドライブにつないでいません', need: 'ログインし直すと同期できます', busy: '同期中…', ok: '同期済み', err: '同期できませんでした', wait: '未同期の変更があります' };

export function vSettings() {
  const st = syncState; const n = countAll(S);
  const drive = `<section class="card set" aria-labelledby="s-drive"><h2 id="s-drive">${ico('cloud')}Googleドライブ</h2>
    <div class="sync-line s-${st}"><i></i><b>${SYNC_TEXT[st] || ''}</b>${M.lastSync ? `<span class="muted">最後の同期 ${fmtFull(M.lastSync)}</span>` : ''}</div>
    <p class="note">データは、あなた自身のGoogleドライブの「${FOLDER}」フォルダに保存します。このアプリが作ったファイルだけを読み書きする権限（drive.file）を使うので、ドライブのほかのファイルは見えません。端末にも同じデータを置くので、電波がないときも使えます。</p>
    ${!CLIENT_ID ? `<p class="note warn">Googleの設定（config.js のクライアントID）がまだ入っていないので、つなげません。README の手順で設定してください。</p>` : ''}
    <div class="btnrow">${!M.linked ? `<button type="button" class="btn pri" data-act="connect">Googleドライブにつなぐ</button>` : `<button type="button" class="btn pri" data-act="syncNow">${st === 'need' ? 'ログインして同期' : '今すぐ同期'}</button><button type="button" class="btn" data-act="switchAcc">アカウントを切りかえ</button><button type="button" class="btn ghost" data-act="unlink">つなぎを解除</button>`}</div></section>`;

  const backup = `<section class="card set" aria-labelledby="s-bk"><h2 id="s-bk">${ico('download')}バックアップ・読み込み</h2>
    <p class="note">ドライブにつないでいると、週に1回、自動でバックアップを作ります（最新5つ）。戻したり読み込んだりする前には、その時点の状態をこの端末に取っておくので、「戻す前にもどす」で取り消せます。</p>
    <div class="btnrow"><button type="button" class="btn" data-act="exportJson">${ico('download')}ファイルに書き出す（JSON・写真つき）</button>
    <label class="btn">${ico('upload')}ファイルを読み込む<input type="file" accept="application/json,.json" data-import hidden></label></div>
    <div class="btnrow">${M.linked ? `<button type="button" class="btn" data-act="backupNow">ドライブに今すぐバックアップ</button><button type="button" class="btn" data-act="listGens">ドライブのバックアップから戻す</button>` : ''}<button type="button" class="btn ghost" data-act="undoRestore">戻す前にもどす</button></div>
    <div id="gens"></div></section>`;

  const p = S.profile;
  const years = []; for (let y = curY() - 10; y >= curY() - 90; y--) years.push(y);
  const prof = `<section class="card set" aria-labelledby="s-prof"><h2 id="s-prof">${ico('partner')}あなたについて</h2>
    <form data-form="profile" class="profile-f"><div class="g3">
    <label class="fld"><span>呼び名 <em>なくてもOK</em></span><input name="name" value="${esc(p.name)}" autocomplete="nickname"></label>
    <label class="fld"><span>生まれた年 <em>なくてもOK</em></span><select name="birthYear"><option value="">入れない</option>${years.map(y => `<option value="${y}" ${p.birthYear === y ? 'selected' : ''}>${y}年</option>`).join('')}</select></label>
    <label class="fld"><span>生まれた月 <em>なくてもOK</em></span><select name="birthMonth"><option value="">入れない</option>${Array.from({ length: 12 }, (_, i) => i + 1).map(m => `<option value="${m}" ${p.birthMonth === m ? 'selected' : ''}>${m}月</option>`).join('')}</select></label></div>
    <p class="hint">年齢と西暦を並べて表示するためだけに使います。生まれた日は聞きません。AIに相談するとき（後の段階）は、送らない設定にできます。</p>
    <div class="btnrow"><button type="submit" class="btn pri">保存する</button></div></form></section>`;

  const cats = list('cats').sort((a, b) => a.order - b.order);
  const catBox = `<section class="card set" aria-labelledby="s-cat"><h2 id="s-cat">${ico('board')}人生カテゴリー</h2>
    <p class="note">名前を変えたり、使わないものを隠したり、自分のカテゴリーを足したりできます。隠しても、ひもづいている記録は消えません。</p>
    <ul class="catlist">${cats.map((c, i) => `<li class="${c.hidden ? 'dim' : ''}"><input aria-label="カテゴリー名" value="${esc(c.name)}" data-catname="${esc(c.id)}"><button type="button" class="icon-btn sm" data-act="catMove" data-id="${esc(c.id)}" data-d="-1" aria-label="上へ" ${i === 0 ? 'disabled' : ''}>${ico('up')}</button><button type="button" class="icon-btn sm" data-act="catMove" data-id="${esc(c.id)}" data-d="1" aria-label="下へ" ${i === cats.length - 1 ? 'disabled' : ''}>${ico('down')}</button><button type="button" class="btn sm ghost" data-act="catHide" data-id="${esc(c.id)}">${c.hidden ? '表示する' : '隠す'}</button></li>`).join('')}</ul>
    <form data-form="catAdd" class="catadd"><input name="name" placeholder="例：ペット、親のこと、海外移住" aria-label="新しいカテゴリー名"><button type="submit" class="btn">${ico('plus', 2)}足す</button></form></section>`;

  const about = `<section class="card set" aria-labelledby="s-about"><h2 id="s-about">このアプリについて</h2>
    <p class="note">理想像 ${n.visions}件・暮らしと価値観 ${n.lifestyle}件・住まい ${n.spaces}件・欲しいもの ${n.wishes}件・保存したもの ${n.clips}件</p>
    <p class="note">みちしるべ バージョン ${VERSION}（データ版 v${S.v}）　｜　<a href="privacy.html">プライバシーポリシー</a></p></section>`;

  return `<div class="page"><header class="phead"><div><div class="kick">Data &amp; settings</div><h1>データ管理・設定</h1></div></header><div class="setgrid">${drive}${backup}${prof}${catBox}${about}</div></div>`;
}
