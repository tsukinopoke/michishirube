# みちしるべ — 人生の計画帳

年齢ごとの理想像、理想の暮らし、住まいや欲しいもの、気になった写真や言葉を集めて、人生の計画にしていくWebアプリです。
サーバーを持たないので、何人使っても運営費は0円です。データは「使う人の端末」と「使う人自身のGoogleドライブ」に保存されます。

> **開発を引き継ぐ人・AIへ：まず [docs/HANDOVER.md](docs/HANDOVER.md) を読んでください。** データの形は [docs/DATA.md](docs/DATA.md)、変更の記録は [CHANGELOG.md](CHANGELOG.md)、テストは tests/ にあります。

## 公開の手順

### 1. GitHub Pagesに置く
1. GitHubで新しいリポジトリを作る（名前 `michishirube`、Public）
2. このフォルダのファイルを全部アップロード（css/ js/ docs/ tests/ のフォルダごと）
3. Settings → Pages → Branch を `main` / `(root)` にして Save
4. 数分後、`https://tsukinopoke.github.io/michishirube/` で開けるようになる

この時点で、端末保存だけのアプリとして動きます（Googleドライブにはまだつなげません）。

### 2. Googleドライブ保存をオンにする（My100と同じプロジェクトを使う）
1. https://console.cloud.google.com/ を開き、プロジェクト「My100」を選ぶ
2. 「Google Auth Platform」→「クライアント」→ My100 で使っているウェブクライアントを開く
3. 「承認済みのリダイレクトURI」に `https://tsukinopoke.github.io/michishirube/` を**追加**して保存（My100 のURIは消さない）
   - 「承認済みのJavaScript生成元」の `https://tsukinopoke.github.io` は、My100 で登録済みなのでそのままでOK
4. 同じクライアントID（My100 の config.js に入っているもの）を、みちしるべの **config.js** の `googleClientId: ''` の `''` の中に貼る
5. GitHubにアップし直す
6. 「対象」→「テストユーザー」に入っている人（自分など）なら、すぐ使えます

## 自分のパソコンで試す
ファイルをダブルクリックで開くと動きません（モジュールという仕組みのため）。フォルダで次を実行して、表示されたURLを開きます。
```
python3 -m http.server 8000
```
→ http://localhost:8000/

## 困ったとき
- 更新したのに画面が古い：スマホで2回再読み込み。それでもだめなら sw.js のキャッシュ名が上がっているか確認
- LINEやInstagramの中で開いてログインできない：Safari／Chromeで開き直す
