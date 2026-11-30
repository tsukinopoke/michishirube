# みちしるべ データの説明書（データ版 v1）

ほかのアプリ（My100など）からみちしるべのデータを読む・書くときの決まりです。
考え方は My100（docs/DATA.md、データ版 v4）とそろえています：**文字列のID・作成時刻 `c`・更新時刻 `u`・消した印 `deleted`・データ版 `v`・1件ずつ新しいほうを残す合体**。

## 保存場所

| 場所 | 中身 |
|---|---|
| 端末 IndexedDB `michishirube` → store `kv` | `data`（データ本体＝下の形）、`meta`（端末ごとの設定）、`preRestore`（戻す・読み込む直前の状態） |
| 端末 IndexedDB `michishirube` → store `photos` | 写真（キー＝写真ID、値＝JPEGのdataURL。長い辺1600px） |
| Googleドライブ「みちしるべ」フォルダ | `michishirube-data.json`（データ本体）、`写真/`（JPEG）、`バックアップ/backup-YYYY-MM-DD.json`（週1回・最新5つ） |
| 書き出しファイル | `{ app: "michishirube", v: 1, at: 日時, data: データ本体, photos: { 写真ID: dataURL } }` |

## データ本体

```
{
  app: "michishirube",
  v: 1,                    // データの版。形を変えたら上げて、js/model.js の migrate() に引っ越し処理を書く
  profile: { name, birthYear, birthMonth, statement（理想の人生のひとこと）, heroPhoto（ホームの写真ID）, c, u },
  visions:   [ 年齢別の理想像 ],
  lifestyle: [ 理想の暮らし・価値観 ],
  spaces:    [ 住まい・インテリア（家全体・部屋） ],
  wishes:    [ 欲しいもの ],
  clips:     [ 保存したもの（写真・URL・SNS・文章） ],
  boards:    [ イメージボード ],     // id "main" が最初からある
  cats:      [ 人生カテゴリー ],
  muses, goals, events, relations, current, scenarios, lifelog: [],   // 後の段階で使う。今は空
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

### 人生カテゴリー（cats）
`{ id, name, base: 最初からあるものか, order: 並び順, hidden: 隠しているか, c, u }`
最初のID：`family` `kids` `career` `money` `home` `learn` `look` `health` `hobby` `social` `mind` `other`（要件 5-1）

## 同期（合体）の決まり
- 端末とドライブのデータを、**1件ずつ `u` が新しいほうを残して**合体する（`js/model.js` の `merge()`）
- `deleted[ID]` の時刻が、その記録の `u` 以上なら消えたものとして扱う
- 消すときは配列から抜くだけでなく、`deleted` に時刻を書く
- `profile` は `u` が新しいほうを使う
- **知らない項目・知らない入れ物も消さずに残す**（新しい版のデータを古いアプリで開いても壊さないため）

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
