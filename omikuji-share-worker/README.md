# 多摩.dev おみくじの結果カード
独立した Cloudflare Worker。既存の GitHub Pages や tamadev-ai Worker は変更しない。X / Discord のクローラーに結果別の OGP（PNG 1200×630）を返し、人が開くと既存の tamadev.jp/omikuji/?result=… に遷移する。D1・R2・外部画像生成 API は利用しない。
- `/r/v3.…` — OGP 付き HTML。
- `/og/v3.….png` — PNG。未知/不正な結果は汎用 OGP 画像へフォールバック。元サイトの結果 URL は保持する。
- フォント・画像を Worker 上でレンダリングせず、事前描画した PNG ストリップ（raw deflate）を合成。既存の抽選確率には影響しない。2027 年の v3 コードを対象とする。
- 最新公開データに合わせて画像を更新する場合: このディレクトリで `node prepare-data.mjs && python build.py && node test.mjs`。Python Pillow と Noto Sans/Serif CJK の JP フォント（Linux の /usr/share/fonts/opentype/noto）が必要。生成された cards.generated.mjs をコミットする。生成結果 sample.png/data.json/test-images はコミット不要。
- デプロイ: Cloudflare Workers の Git 連携で本ディレクトリをルートに指定、または対象アカウントで `npx wrangler deploy`。新規 Worker / サブドメイン omikuji.tamadev.jp のみ。公開後、通常アクセス・Twitterbot・OGP PNG・元結果の復元を確認してから公式サイトの X シェア先を切り替える。
- 既存 Free プランでの実機負荷確認が必要。課金プラン変更不要。実行時に DB や画像保管はしない。

## 2027-01-01 本番公開
Cloudflare Dashboardから新規Workerのみ直接デプロイ。GitHub連携なし。デプロイ時は `cards.generated.mjs` の `export const CARDS` を `const CARDS` に変更した定義と `index.mjs` のimport行を除いたコードを1ファイルに結合。専用カスタムドメインは omikuji.tamadev.jp。標準のWorkers Logsは維持。今後の更新も同じ新規Workerのみ対象。
