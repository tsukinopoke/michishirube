# みちしるべ データの説明書（データ版 v1）

ほかのアプリ（My100など）からみちしるべのデータを読む・書くときの決まりです。
考え方は My100（docs/DATA.md、データ版 v4）とそろえています：**文字列のID・作成時刻 `c`・更新時刻 `u`・消した印 `deleted`・データ版 `v`・1件ずつ新しいほうを残す合体**。

## 保存場所

| 場所 | 中身 |
|---|---|
| 端末 IndexedDB `michishirube` → store `kv` | `data`（データ本体＝下の形）、`meta`（端末ごとの設定）、`preRestore`（戻す・読み込む直前の状態）、`syncBase`（前の同期のときの各記録の `u`。食いちがいを見つけるため）、`conflicts`（同期で食いちがったものの一覧。この端末だけ・最大50件） |
| 端末 IndexedDB `michishirube` → store `photos` | 写真（キー＝写真ID、値＝JPEGのdataURL。長い辺1600px） |
| Googleドライブ「みちしるべ」フォルダ | `michishirube-data.json`（データ本体）、`写真/`（JPEG）、`バックアップ/backup-YYYY-MM-DD.json`（週1回・最新5つ） |
| ZIPの書き出し | `michishirube-data.json`（下のJSONと同じ形・写真は入れない）、`写真/写真ID.jpg`、`CSV/〇〇.csv`（読み込みには使わない）、`はじめに読んでね.txt` |
| JSONの書き出しファイル | `{ app: "michishirube", v: 1, at: 日時, data: データ本体, photos: { 写真ID: dataURL } }` |

## データ本体

```
{
  app: "michishirube",
  v: 1,                    // データの版。形を変えたら上げて、model.js の migrate() に引っ越し処理を書く
  profile: { name, birthYear, birthMonth, statement（理想の人生のひとこと）, heroPhoto（ホームの写真ID）, dismissed（抜け漏れチェックで「気にしない」にした項目 { キー: 時刻 }）, c, u },
  visions:   [ 年齢別の理想像 ],
  lifestyle: [ 理想の暮らし・価値観 ],
  spaces:    [ 住まい・インテリア（家全体・部屋） ],
  wishes:    [ 欲しいもの ],
  clips:     [ 保存したもの（写真・URL・SNS・文章） ],
  boards:    [ イメージボード ],     // id "main" が最初からある
  cats:      [ 人生カテゴリー ],
  goals:     [ 目標 ],
  current:   [ いまの自分 ],
  relations: [ 目標どうしのつながり ],
  skills:    [ 資格・スキル・経験 ],
  costs:     [ 毎月・毎年かかるお金 ],
  gaps:      [ 理想と現状の判定 ],
  muses:     [ 憧れの人物・対象 ],
  scenarios: [ シナリオ比較 ],
  lifelog:   [ 記録・振り返り ],
  consults:  [ AI相談の記録 ],
  talks:     [ パートナーと話し合うこと ],
  shareCfg:  { me, name, email, partnerFileId, u },   // パートナー共有の設定
  partner:   null か { 相手から受け取った内容 },
  events:    [],                    // 後の段階で使う。今は空
  deleted:  { "ID": 時刻 },         // 消した印（同期で復活させない）
  photoMap: { "写真ID": "ドライブのファイルID" }
}
```

### どの記録にもある項目
| 項目 | 意味 |
|---|---|
| id | 一意のID（文字列）。時刻＋乱数 |
| c / u | 作った時刻 / **更新した時刻（同期で新しいほうを残すのに使う。変えたら必ず更新）** |
| state | `current` 今の考え / `undecided` 未定・検討中 / `past` 過去の考え（要件 12-5・19-2） |
| share | `private` 自分だけ（初期値）/ `partner` パートナーと共有（第7段階で使う） |
| hist | 変更の記録 `[{ at: 時刻, f: { 項目名: 変わる前の値 } }]`。新しい順・最大30件 |
| photos | 写真IDの配列 |

### 年齢別の理想像（visions）
`{ age: 40 | null（null＝いつか）, when: "結婚後" など, title, summary, items: [{ aspect, text }], photos }`
`aspect` は理想像の見出し（要件 4-3）：`look` 外見・ファッション / `belong` 持ち物・愛用品 / `learn` 知識・教養 / `mind` 内面・価値観 / `manner` 話し方・振る舞い / `habit` 生活習慣 / `home` 住まい・暮らし / `people` 人間関係 / `family` 家族・パートナー / `career` 仕事・キャリア / `money` 経済状況 / `other` その他

### 理想の暮らし・価値観（lifestyle）
`{ kind: "life" 理想の暮らし | "value" 大切にしたいこと | "day" 理想の一日 | "other", title, text, cats: [カテゴリーID], photos }`

### 住まい・インテリア（spaces）
`{ kind: "home" 家全体 | "room" 部屋, name, parent: 家のID（部屋のとき）, style: 雰囲気のことば, notes, photos }`

### 欲しいもの（wishes）
`{ name, kind: "furniture" 家具 | "appliance" 家電 | "goods" 雑貨 | "fashion" 服・小物 | "other", spaceId, price: 円, url, status: "want" 欲しい | "thinking" 検討中 | "have" 手に入れた | "dropped" やめた, memo, photos }`

### 保存したもの（clips）
`{ type: "photo" | "url" | "sns" | "text", title, url, site: "Instagram" などURLから判定した名前, text: 文章（SNSは貼り付けた本文）, note: 自分のメモ, photos（SNSはスクリーンショット）, cats, visionId, spaceId }`
SNSの投稿やURLの中身は**自動では取り込みません**（サーバーがないため）。URLは https:// と http:// だけ保存できます。

### イメージボード（boards）
`{ id: "main", title, items: [clipのID（並び順）], c, u }`

### 目標（goals）
`{ title, detail, type, status, whenType, age, year, yearEnd, event, cat, visionId, why（目的・理由）, ideal（どうなったら「できた」）, priority, cost（円）, costType, saved（準備済み・円）, spent（実際に使った・円）, myShare（自分の負担 %・初期値100）, progress（0〜100）, skills, exp, unknowns（まだ決まっていないこと）, notes, related: [], links: [], photos }`
- `type`（要件 6-2）：`once` 一度やれば終わり / `yearly` 毎年 / `routine` 毎月・毎日 / `keep` 維持 / `multi` 数年かけて / `deadline` 年齢・期限 / `someday` 時期未定
- `status`：`idea` 検討中 / `todo` まだ / `doing` 進行中 / `done` 達成 / `hold` 保留 / `dropped` やめた
- `whenType`（要件 11-3）：`age`（`age` を使う）/ `year`（`year`）/ `range`（`year`〜`yearEnd`）/ `event`（`event` の文字。例「結婚後」）/ `none` 未定
- `priority`：`high` / `mid` / `low`
- `costType`（要件 10-2）：`once` 一度だけ / `saving` 将来のための積立 / `yearly` 毎年 / `monthly` 毎月 / `keep` 維持費（毎月）。`once`・`saving` は「ためて用意するお金」、ほかは継続費用として年ごとの必要額に入る
- `related`：目標どうしのつながり（第2段階で使う。今は空）。`links`：My100など外のアプリとのつながり（第7段階。今は空）

### いまの自分（current）
`{ aspect, kind, text, confidence, basis }`
- `aspect`：理想像と同じ見出し（上の visions の aspect と同じ値）。同じ見出しどうしを「理想とくらべる」で横に並べる
- `kind`：`now` いまの状態 / `done` もうできていること / `improve` 変えたいこと（要件 8-2）
- `confidence`：`sure` たしか / `rough` だいたい / `unsure` あやふや。`basis`：根拠・メモ

### 目標どうしのつながり（relations）
`{ id, from: 目標ID, to: 目標ID, type, note, c, u }`（hist・state・share は持たない。1本ずつ合体する）
- `type`（要件 6-3）：`need` from は to のために必要 / `before` from を to より先に終わらせる / `condition` to が整ったら from を始める / `parallel` 同時に進めたい / `affects` from が to に影響する / `choice` どちらかを選ぶ
- 順番のあるもの：`need`・`before` は from → to、`condition` は to → from（関連図で左から右、影響確認で使う）
- 目標を消しても、つながりの記録は残る（両方の目標があるものだけ表示する）

### 資格・スキル・経験（skills）
`{ name, kind, status, year（何年までに）, priority, cost, progress, goalIds: [目標ID], notes }`
- `kind`（要件 9章）：`cert` 資格 / `knowledge` 専門知識 / `language` 言語 / `tech` 技術 / `work` 経験したい仕事 / `activity` 挑戦したい活動 / `place` 行ってみたい場所
- `status`：`want` これから / `doing` 取り組み中 / `done` 身についた / `hold` 保留
- `goalIds`：いくつもの目標で同じ資格を共有する（重複登録しない）

### 毎月・毎年かかるお金（costs）
`{ title, type: monthly | yearly | keep | once, amount（円）, startYear, endYear, cat, myShare（%）, notes }`

### 憧れの人物・対象（muses）
`{ name, kind, photos, url, desc, attraction（惹かれたところ）, adopt（取り入れたいところ）, ages（反映したい時期・自由入力）, actions（必要なこと）, cats }`
- `kind`：`real` 実在の人物 / `sns` SNSで見た人 / `fiction` 映画・ドラマ・本の登場人物 / `history` 歴史上の人物 / `street` 街で見かけた人 / `image` 写真・イラスト / `place` 部屋・建物・場所 / `life` 暮らし方

### シナリオ比較（scenarios）
`{ title, question（迷っていること）, basis（分かれ道の時期・条件）, options: [選択肢], leaning（いま気になっている選択肢のID・空なら決めていない）, notes }`
- `state` のはじめは `undecided`（未定・検討中）
- 選択肢：`{ id, name, cost（円）, work, home, when, pros, cons, impact, unknowns, goalIds（影響する目標） }`。2〜4つ
- 選択肢は「決定」ではなく「ありえる道」。選んでも目標は自動では変えない

### 記録・振り返り（lifelog）
`{ date（YYYY-MM-DD）, kind, title, text, photos, goalId, visionId }`
- `kind`：`done` できたこと / `place` 訪れた場所 / `exp` 経験したこと / `surprise` 想定外の出来事 / `interest` 新しい興味 / `changed` 考えが変わった / `next` これから変えたいこと / `closer` 理想に近づいた実感
- 「変更の記録」の画面は新しいデータを持たず、各記録の `hist` と `state: past` を集めて表示する

### 見た目の色
- `profile.theme`：`sakura`（はじめ）/ `sky` / `mint` / `peach` / `mono`。ないときは sakura。0.12.0 から

### パートナー共有
- `shareCfg`：`me`（自分のID。どの端末でも同じになるよう、合体のときは小さいほう）、`name`（相手の画面に出る呼び名）、`email`（ドライブで招待した相手）、`partnerFileId`（相手の共有ファイルのID）、`u`
- `partner`：`{ id, name, at（相手が書き出した時刻）, catNames, items: { visions, lifestyle, muses, goals, wishes, spaces, costs }, changed（前回から変わったID）, removed, first, readAt, u }`。合体は `u` が新しいほう
- 共有ファイル（書き出し・ドライブの `みちしるべ/michishirube-share.json`）：`{ app: "michishirube-share", v: 1, at, from: { id, name }, catNames, items, talks, talksDeleted }`。items は `share: "partner"` かつ「過去の考え」でないものだけ、決まった項目だけ（写真・hist・メモ・準備済みの額は入れない）
- 話し合うこと（talks）：`{ id, topic, key（比較から作ったとき "asp:見出し" など）, views: { 人のID: { text, u } }, status（notyet / talking / same / diff / agreed）, agreement, reason, goalId }`。受け取ったときは記録ごとに新しいほう、`views` は人ごとに新しいほうを残す
- 端末の `meta`：`shareFileId`（自分の共有ファイル）、`shareErr`・`partnerErr`

### My100連携
- 目標（goals）に `my100: { id: My100の目標ID, at }` を足す（つながっているときだけ）
- My100へ送るとき、My100の目標に `michiId`（みちしるべの目標ID）を入れる。**My100側でこの項目名を使うかは、My100の次の版で決めること**（My100のHANDOVER 7章「みちしるべの目標ID」欄）
- My100のデータ（`今年やりたい100のこと/data-v4.json`）は、v が 4 のときだけ読み書きする。読んでから合わせて書き、知らない項目は消さない
- 読んだMy100のデータは、端末の kv `my100` に控える（同期しない）

### AI相談の記録（consults）
`{ id, date, theme, question, advice（AIの答えの文章。JSONの部分は除く）, proposed（案の数）, applied（反映した数）, c, u }`
- AIの答えのJSON（`{ "michishirube_ai": 1, "changes": [{ op: add|update|delete, col, id, data, reason }] }`）は保存しない。AIが変えてよい種類と項目は `ai.js` の `SCHEMA` だけ（visions・lifestyle・muses・goals・current・skills・costs）

### 理想と現状の判定（gaps）
`{ id, visionId, aspect, level, next（次の一歩）, need, c, u }`（理想像と見出しの組ごとに1件）
- `level`：`ok` できている / `some` 少し足りない / `lack` 足りない / `unknown` まだわからない

### お金の計算（money.js）
- 自分の負担分 ＝ cost × myShare ÷ 100
- 用意しておく年 ＝ 期間の目標は yearEnd、それ以外は目標の年
- 残りの月数 ＝ その年の1月まで（今年の目標なら今年の12月まで）
- 毎月の必要積立 ＝（自分の負担分 − saved）÷ 残りの月数（切り上げ）

### 人生カテゴリー（cats）
`{ id, name, base: 最初からあるものか, order: 並び順, hidden: 隠しているか, c, u }`
最初のID：`family` `kids` `career` `money` `home` `learn` `look` `health` `hobby` `social` `mind` `other`（要件 5-1）

## 同期（合体）の決まり
- 端末とドライブのデータを、**1件ずつ `u` が新しいほうを残して**合体する（`model.js` の `merge()`）
- `deleted[ID]` の時刻が、その記録の `u` 以上なら消えたものとして扱う
- 消すときは配列から抜くだけでなく、`deleted` に時刻を書く
- `profile` は `u` が新しいほうを使う
- **知らない項目・知らない入れ物も消さずに残す**（新しい版のデータを古いアプリで開いても壊さないため）
- **食いちがい**（`conflicts.js`）：合体の前に、前の同期（`syncBase`）より後に両方で変わった記録を探す。合体の決まりは変えず、残らなかったほうを `conflicts` に取っておき、残ったほうの `hist` にも `{ at, f, sync: 1 }` で入れる。はじめての同期（`syncBase` なし）では探さない
- 端末の設定 `meta` の `acct` はつないでいるGoogleアカウントのメール。違うアカウントでつながったら、フォルダの記録を消し、`reupLeft`（入れ直す写真ID）を作って新しいドライブに写真を入れ直す

## ほかのアプリから書き込むときの約束（My100と同じ）
1. 新しい記録には、重ならないIDと `u: Date.now()` をつける
2. 変えた記録は `u` を今の時刻にする
3. 知らない項目は消さずにそのまま残す
4. 書く前に `michishirube-data.json` を読み、合体してから書く（上書きしない）
5. 不安なときは、書く前に自分でバックアップを取る

## My100との連携（第7段階で確定する）
- My100 のデータは同じ Google Cloud プロジェクト「My100」の drive.file で読む予定（実装時に動作確認）
- みちしるべ側に連携の情報を持たせる予定（例：goals の1件に `links: [{ app: "my100", id, year }]`）。My100 の仕様は推測で変えない
- 目標の種類・状態の対応表は「みちしるべ 開発前提提案書」2章
