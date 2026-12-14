# 多摩.dev アドカレ2026｜年末年始の延長戦

Adventarの12/1〜12/25は[公式埋め込み](https://adventar.org/calendars/12773/embed)を使い、12/26〜12/31の6枠だけを、このWorkerの専用D1に保存します。募集・表示・承認の画面は既存の試作版と同じです。2027年1月1日 00:00 JSTに申込みは閉じますが、公開済み記事の閲覧と主催者の編集は続けられます。申込者のメールは集めません。移植作業時に試作版のDBを読み取り、登録が0件であることを確認しました。切替時に試作版に新しい登録があれば、空のまま切り替えず、別途データを移してください。

## 本番の現在の構成（2026-12-14）

- 本番: https://tamadev-advent-2026.hiliteeternal.workers.dev/ 。管理画面は `/manage`（Cloudflare Access、主催者本人のみ）。
- 専用D1にはダッシュボードで `0001_extension.sql` のスキーマを適用済みです。既存の本番DBへ同じSQLやマイグレーションをそのまま再適用しないでください。新規環境用の手順は下記です。
- 本番で受付を開始済みです。再デプロイ時に `REGISTRATION_OPEN`、DBバインディング、レート制限、Accessの設定を維持してください。リポジトリ内の設定例は初期値を閉じた状態にしてあります。
- WorkerはCloudflareが検証した実行時の認証情報を使い、アプリIDと主催者メールを照合します。認証情報が取得できない場合は署名付きトークンを同じ条件で検証します。

## 1. 専用DBとWorkerを作成（受付はまだ閉じる）

作業ディレクトリは **tamadev-site/advent-extension-worker/**。既存の `lunch-match-worker` や `worker` では実行しないでください。Worker/D1とも名前は **tamadev-advent-2026** です。同名の別リソースがある場合は上書きしないでください。以下はWindows PowerShell用です。

```powershell
npx.cmd wrangler whoami
npx.cmd wrangler d1 create tamadev-advent-2026
```

ログインが必要な場合は `npx.cmd wrangler login`。作成結果の **database_id** で `wrangler.jsonc` のゼロから始まる仮IDを置換します。ランチマッチングのDBは使いません。初回の `REGISTRATION_OPEN` は `false` のまま。

```powershell
npx.cmd wrangler d1 migrations apply tamadev-advent-2026 --remote
npx.cmd wrangler deploy
```

表示された `workers.dev` URLを確認。初期想定は `https://tamadev-advent-2026.hiliteeternal.workers.dev/` です。想定と違う場合は、公式サイトの延長戦カードのリンク先も実際のURLに合わせます。異なるサブドメインに切り替える場合も、Adventarの元リンクは変えません。

## 2. 管理画面だけをCloudflare Accessで保護

Worker全体を非公開にすると申込みも見られません。アカウント全体を保護する設定も変更しないでください。

1. Cloudflare Zero Trust → Access → Applications で Self-hosted アプリを作り、**このWorkerのURLの `/manage` と `/manage/*`** を同じアプリに登録します。[パスの設定](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)・[WorkersのAccess](https://developers.cloudflare.com/workers/configuration/cloudflare-access/)を参照。管理画面のGETと保存・承認のPOSTが同じアプリの保護範囲になっていることを確認します。
2. Allowは主催者のメールアドレスだけ。Everyone・Bypassは入れません。認証方法はOne-time PINなど、利用できるものを選びます。
3. チームURL（`https://チーム名.cloudflareaccess.com`）と、そのAccessアプリの **Application Audience (AUD) Tag** を確認します。[AUD/署名](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)

```powershell
npx.cmd wrangler secret put ACCESS_TEAM_DOMAIN
npx.cmd wrangler secret put ACCESS_AUD
npx.cmd wrangler secret put ORGANIZER_EMAIL
```

各コマンドで値を入力します。値はソースにもGitにも入れません。WorkerはCloudflare Accessが発行した正しい署名・アプリ・有効期限・主催者メールを確認できたときだけ管理画面を返します。未設定時は拒否します。

## 3. 動作確認後、受付・公式サイトの順に公開

1. サインアウトしたブラウザでWorkerのトップは表示され、`/manage` を開くとログインか拒否になることを確認します。主催者として認証し、管理画面と保存操作を確認します。
2. `wrangler.jsonc` の `REGISTRATION_OPEN` を `true` に変更して `npx.cmd wrangler deploy`。未ログインの別端末で延長戦の6枠・フォームが表示されることを確認。テスト投稿をするなら公開せず主催者画面で削除します。途中で中止する場合は設定を `false` に戻して再デプロイします。
3. **Workerが開けることを確認してから**、公式トップの「みんなのアウトプット」に追加した延長戦カードを反映します。元のAdventarカードはそのまま。懇親会・ランチマッチング・既存Workerは無変更です。

## GitHubへの反映

同梱の `tamadev-advent-2026.patch` は、公式トップのカード追加と、専用Worker一式を追加します。新規ブランチで、リポジトリ直下から適用してください。

```powershell
git switch -c feature/advent-2026-extension
git apply --check "C:\path\to\tamadev-advent-2026.patch"
git apply "C:\path\to\tamadev-advent-2026.patch"
```

ZIP内の `advent-extension-worker/` は同じソースです。Workerをリポジトリの外で動かす場合も使えます。リンクを載せる前に動作確認し、実際の本番URLと公式トップのリンクが一致することを確認してからマージします。この作業は `main` 直接変更を前提にしません。

## テスト

`node --test`（Node.js 24）。Adventar埋め込み、6枠、申込み、重複拒否、承認前の非公開、1日1件、記事URL更新、非公開に戻す操作、管理画面の認証、受付の停止と締切後のアーカイブをローカルで検証できます。

12/31までの変更はWorkerコードのみ。本番D1の再マイグレーションは不要です。旧1/1枠の既存レコードは削除せず、公開ページや新規申込の対象から外し、主催者画面の「対象期間外（保存済み）」に表示します。

### 任意のプロフィールURLとアイコン画像
- プロフィールURLは有効なHTTPS URLのみ。GitHub、X、個人サイトなどに対応します。記事URLとは別項目で、どちらも未入力で申し込めます（参加に必須なのは希望日と表示名のみ。タイトル欄も任意です）。
- 任意のアイコンはブラウザで中央を切り出して128×128のWebPにし、元画像は送信しません。受け取ったWebPから撮影情報などを除き、画像部分だけを保存します。画像は承認された申込みだけ公開し、サーバーからXやGitHub APIに問い合わせることはありません。
- 既存本番DBへの反映は `0002_profiles.sql` の2列追加のみを一度実行し、両列を確認してからWorkerコードを更新します。手動適用済みの `0001_extension.sql` や全マイグレーションの一括再適用は行いません。旧Workerに戻しても追加列はそのままで問題ありません。
