// みちしるべ の設定ファイル（アップデートしても、このファイルは上書きしないでね）
window.MICHI_CONFIG = {
  // Google Cloud の「OAuth クライアントID」。My100 と同じプロジェクト「My100」のクライアントIDを使う（HANDOVER.md 5章）
  googleClientId: '971841019053-meur88nhallnac4ga8neqdbj2op5ntom.apps.googleusercontent.com',
  // iPhoneでのログインを「画面ごと切りかえ」にする（Google Cloud の「承認済みのリダイレクトURI」に appUrl を登録してから true に）
  loginRedirect: true,
  // 公開するURL（最後は / で終わる）
  appUrl: 'https://tsukinopoke.github.io/michishirube/'
};
