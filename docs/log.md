# ドキュメントの更新履歴

## 2026-12-08

* **Creation**: EPIC #5・#13・#15・#16 の総合試験（再試験）の報告を追加した。f008c1e（m4/phase3）をヘッドレスの Google Chrome 158 で 1 回のビルド・1 回のアプリ起動で続けて試験し、[#5 4 回目](test-reports/epic-0005-follow-feed-r4.md)・[#13 2 回目](test-reports/epic-0013-dm-r2.md)・[#15 2 回目](test-reports/epic-0015-pwa-push-r2.md)（OS の通知を押す操作だけ未実施）・[#16 3 回目](test-reports/epic-0016-reels-r3.md)。証拠は `test-reports/evidence/epic-0005-r4/`・`epic-0013-r2/`・`epic-0015-r2/`・`epic-0016-r3/`。
* **Creation**: [EPIC #1 開発基盤の総合試験（4 回目）](test-reports/epic-0001-dev-foundation-r4.md)・[EPIC #4 投稿（6 回目）](test-reports/epic-0004-post-create-detail-r6.md)・[EPIC #6 リアクション（3 回目）](test-reports/epic-0006-reactions-like-comment-r3.md)・[EPIC #7 MVP の品質（4 回目）](test-reports/epic-0007-mvp-quality-r4.md) を追加した。f008c1e（m4/phase3）で、ヘッドレスの Google Chrome 158 と ADR-0097 の CI 証拠により 4 つの EPIC をまとめて（バッチ B）やり直し、全て PASS（証拠は `test-reports/evidence/epic-0001-r4/`・`epic-0004-r6/`・`epic-0006-r3/`・`epic-0007-r4/`）。
* **Creation**: [EPIC #9 ストーリーの総合試験（r3）](test-reports/epic-0009-stories-r3.md) を追加した。f008c1e（m4/phase3）で 5 つの AC が PASS（ヘッドレスの Google Chrome 158、手前のアプリは前後とも Slack）。証拠は `test-reports/evidence/epic-0009-r3/`。
* **Creation**: [EPIC #11 通知の総合試験（r3）](test-reports/epic-0011-notifications-r3.md) を追加した。f008c1e で 5 つの AC が PASS。証拠は `test-reports/evidence/epic-0011-r3/`。
* **Creation**: [EPIC #87 見た目の総合試験（r5）](test-reports/epic-0087-visual-r5.md) を追加した。f008c1e で 11 の AC が PASS（466 測定、グリッドの preload のリンクは 0 本）。証拠は `test-reports/evidence/epic-0087-r5/`。
* **Creation**: [EPIC #110 ハーネスの改善の総合試験（r4）](test-reports/epic-0110-harness-r4.md) を追加した。f008c1e で AC-5 を除く 8 つが PASS。#162 AC-3 の証拠（手前のアプリ Slack → Slack）を含む。証拠は `test-reports/evidence/epic-0110-r4/`。
* **Creation**: [ADR-0097](adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md) を追加した。総合試験は CI を証拠にして verify と回帰の E2E を流さず、やり直しは `scripts/retest-needed.mjs` が 1 のときだけ、まとめて行う。ADR-0048 のやり直しの対象と ADR-0012 の回帰の補助の証拠を置き換えた（#163）。
* **Creation**: [ADR-0096](adr/0096-epic-test-runs-headless-google-chrome.md) を追加した。総合試験はインストール済みの Google Chrome をヘッドレスで動かし、利用者の画面に窓を出さない。ADR-0094 のブラウザの手段と ADR-0012 のヘッドレスの扱いを置き換え・狭めた（#162）。
* **Creation**: [EPIC #12 保存の総合試験（3 回目）](test-reports/epic-0012-bookmarks-r3.md) を追加した。d66b337（m4/phase3）で 4 つの AC が PASS（#29・#64/#105・#66・#156・#154 の後。保存済みの一覧はブロックと非公開で相手の投稿を隠す。グリッドの preload のリンクは 0 本、警告は 0 件。証拠は `test-reports/evidence/epic-0012-r3/`）。
* **Creation**: [EPIC #10 発見の総合試験（4 回目）](test-reports/epic-0010-discovery-r4.md) を追加した。83ac4a6（m4/phase3）で 5 つの AC が PASS（#156・#154・#157・#151・#148 の後。グリッドの画像の preload のリンクは 0 本、警告は 0 件。証拠は `test-reports/evidence/epic-0010-r4/`）。
* **Creation**: [ADR-0095](adr/0095-integration-tests-run-with-at-most-four-workers.md) を追加した。verify の `integration` の手順に `--maxWorkers=4` を付け、外の負荷での時間切れを減らす（#160）。
* **Creation**: [ADR-0093](adr/0093-explore-rank-specs-run-in-their-own-serial-project.md) を追加した。`maxExploreLikeCount()` を使う 3 つの E2E を `*.explore-rank.spec.ts` にし、`workers: 1` の project `explore-rank` で互いに並べずに流す（#157）。
* **Creation**: [EPIC #3 プロフィールの総合試験（5 回目）](test-reports/epic-0003-profile-r5.md) を追加した。f497951（m4/phase3）で 5 つの AC が PASS（#156・#154・#151 の後。グリッドは 3:4・1px、画像の preload のリンクと警告は 0。証拠は `test-reports/evidence/epic-0003-r5/`）。
* **Creation**: [ADR-0094](adr/0094-epic-test-heavy-steps-take-the-verify-lock.md) を追加した。総合試験のビルド・ブラウザの操作・回帰の E2E を `heavy.mjs` 越しに流す（#158）。
* **Creation**: [ADR-0094](adr/0094-epic-test-heavy-steps-take-the-verify-lock.md) を追加した。総合試験のビルド・ブラウザの操作・回帰の E2E を `heavy.mjs` 越しに流す（#158）。 総合試験のブラウザの操作は CDP の手順書を先に、chrome-devtools の MCP を代わりにし、[ADR-0045](adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) の手段の順番を置き換えた。
* **Creation**: [EPIC #2 アカウントの総合試験（3 回目）](test-reports/epic-0002-account-signup-login-r3.md) を追加した。74e4756（m4/phase3）で 5 つの AC が PASS（#29 のタイトルとフッター、#149、#154 の後）。回帰の verify は負荷による時間切れで integration の段を通らなかった（証拠は `test-reports/evidence/epic-0002-r3/`）。
* **Creation**: [EPIC #14 安全の総合試験（4 回目）](test-reports/epic-0014-safety-r4.md) を追加した。1217917 で AC-1〜AC-5 が PASS。#156 の後、`/explore` の preload の警告は 0 件、グリッドの preload のリンクは 0 本、`Unable to enqueue` は 0 件（証拠は `test-reports/evidence/epic-0014-r4/`）。
* **Creation**: [EPIC #14 安全の総合試験（3 回目）](test-reports/epic-0014-safety-r3.md) を追加した。a7d5449 で AC-1〜AC-4 が PASS、AC-5 は `/explore` の preload の警告 3 件で FAIL。警告が出た時点の画像の状態を記録した（証拠は `test-reports/evidence/epic-0014-r3/`）。
* **Creation**: [ADR-0092](adr/0092-grid-images-are-wrapped-in-picture-to-skip-auto-preload.md) を追加した。一覧のグリッドの画像を `<picture>` で包み、React の自動の先読みを出さない（#156）。
* **Creation**: [発見の画面の preload の警告の再現の調査](research/explore-preload-warning.md)（#155）を追加した。再現できず、製品は変えていない。
* **Creation**: [ADR-0091](adr/0091-copy-opennext-cloudflare-node-wrapper-to-drop-late-chunks.md) を追加した。切断のあとの chunk で `Unable to enqueue` が worker を止めるため、OpenNext の `cloudflare-node` wrapper を `src/shared/opennext/` に写して `write` だけを変えた（#154。版を上げても直らなかった）。
* **Creation**: [ADR-0090](adr/0090-absolute-times-are-written-in-japan-time.md) を追加し、[conventions.md](architecture/conventions.md) に「画面の日時」の節を足した。画面の絶対の日時は共有の `formatDateTime` で `Asia/Tokyo` に固定して書く（#151、管理の画面の React エラー #418 の修正）。
* **Creation**: [EPIC #10 発見の総合試験（3 回目）](test-reports/epic-0010-discovery-r3.md) を追加した。546e983（m4/phase3）で 5 つの AC が公開アカウントで PASS、ブロック（#64/#105）・非公開アカウント（#66）・タイトルとフッター（#29）の画面での動きを記録した（証拠は `test-reports/evidence/epic-0010-r3/`）。
* **Creation**: [EPIC #14 安全の総合試験（2 回目）](test-reports/epic-0014-safety-r2.md) を追加した。5e9886a で AC-1〜AC-4 が PASS、1 回目の `/admin` の水和エラーは消えたが、AC-5 は `/explore` の preload の警告 1 件で FAIL（証拠は `test-reports/evidence/epic-0014-r2/`）。
* **Creation**: [EPIC #14 安全の総合試験](test-reports/epic-0014-safety.md) を追加した。c5b1083 で AC-1〜AC-4 が PASS、AC-5 が `/admin` の水和エラー（React #418）で FAIL（証拠は `test-reports/evidence/epic-0014/`）。
* **Creation**: [EPIC #3 プロフィールの総合試験（4 回目）](test-reports/epic-0003-profile-r4.md) を追加した。0b95e2a で 5 つの AC が公開アカウントで PASS、非公開アカウント（#66）での画面の変化を記録した（証拠は `test-reports/evidence/epic-0003-r4/`）。
* **Creation**: [EPIC #5 フィードとフォローの総合試験（3 回目）](test-reports/epic-0005-follow-feed-r3.md) を追加した。822eecf（m4/phase3）で 7 つの AC が全て PASS（証拠は `test-reports/evidence/epic-0005-r3/`）。
* **Creation**: [EPIC #13 DM の総合試験](test-reports/epic-0013-dm.md) を追加した。5988cb2 で 6 つの AC が全て PASS（証拠は `test-reports/evidence/epic-0013/`）。

## 2026-12-07

* **Update**: DM の既読・未読の数・ストーリーへの返信の仕様を [routes.md](architecture/routes.md)（`markConversationRead`・`replyToStory` の行と、`getConversation`・`listConversations` の書き換え）と [conventions.md](architecture/conventions.md)（`ConversationSummary` の `unreadCount`）に反映した（#63）。

## 2026-12-04

* **Creation**: [EPIC #15 PWA とプッシュ通知の総合試験](test-reports/epic-0015-pwa-push.md) を追加した（Google Chrome 158、18d00f9）。写真と出力は `test-reports/evidence/epic-0015/`。
* **Creation**: [E2E の page.route の一覧](research/e2e-route-audit.md)と [ADR-0086](adr/0086-route-before-goto-lint-rule.md)（E2E の `page.route` は `page.goto` の前に入れ、lint の規則 `insta/route-before-goto` で守らせる）を追加した（#142）。
* **Creation**: [EPIC #16 縦型動画フィードの総合試験（2 回目）](test-reports/epic-0016-reels-r2.md)を追加した。m4/phase3 の e429c6f、実 Chrome、4 つの AC が全て PASS。#143 の修正（作者リンクの幅）を 3 幅で確かめた。

## 2026-12-03
* **Creation**: [ホームのおすすめのフォローの E2E が、たまに落ちる原因の調査](research/home-aside-follow-flake.md)を追加した（#140）。原因は、3 回目のクリックの直前に入れた `page.route` を POST がすり抜けて本物のサーバーに届くこと（製品は正しい）。直しの PBI の案を書いた。
* **Creation**: [EPIC #16 縦型動画フィードの総合試験](test-reports/epic-0016-reels.md)を追加した。m4/phase3 の 2e3ceba、実 Chrome 158、4 つの AC が全て PASS。
* **Creation**: [負荷のあるマシンで結合テストが 5 秒の時間切れで落ちる原因の調査](research/integration-timeouts-under-load.md)を追加した（#138）。3 状態の計測で、鍵の外の重い実行が 1 本あたりの時間を中央値 1.3〜2.0 倍、最大 7.1 倍に伸ばすことと、直しの PBI の案を書いた。
* **Update**: 投稿の通報（#65）で、[data-model.md](architecture/data-model.md) の `reports`（`0019`。`'removed'` の状態は CASCADE で行ごと消えるので外した）、[routes.md](architecture/routes.md) に `reportPost` / `listReports` / `resolveReport`、[conventions.md](architecture/conventions.md) に `ReportView` と通報の上限（1 ユーザー 1 時間 20 件）を足した。
* **Creation**: [ADR-0085](adr/0085-heavy-commands-take-the-verify-lock.md)（広い vitest と Playwright は verify と同じ鍵を取る `scripts/heavy.mjs` 越しに流す）を追加した（#139）。
* **Creation**: [ADR-0084](adr/0084-work-after-the-response-goes-to-waituntil.md)（応答の後に続ける仕事は `ctx.waitUntil` に渡し、その失敗は呼んだ側の結果を変えない）を追加した。いいね・コメント・フォローの Web Push の送信（#103）がこれに従う。
* **Creation**: [ADR-0083](adr/0083-dm-photos-live-in-a-private-bucket-served-by-the-app.md)（DM の写真は匿名の読み出しの無い別のバケットに置き、参加者を確かめるアプリの経路だけで配る）を追加し、DM の写真（#62）で [routes.md](architecture/routes.md) に `requestMessageImageUpload`・`getMessageImage` と `sendMessage` の写真の入力、[conventions.md](architecture/conventions.md) の `MessageView.image`、[overview.md](architecture/overview.md) と [local-development.md](guides/local-development.md) に `S3_PRIVATE_BUCKET`、スロットの非公開のバケットを書いた。
* **Update**: DM の受信（#102）で、[routes.md](architecture/routes.md) に `streamDirect`（`GET /api/direct/stream`。ADR-0050 を DM に当てたもの）の行を足した。
* **Creation**: [ADR-0080](adr/0080-reels-serve-uploaded-mp4-without-transcoding.md)（リールの動画は変換せず、ブラウザが上げた MP4 をそのまま配り、長さはサーバーが `mvhd` から読む）を追加した（#53）。
* **Update**: リール（#53）で、[data-model.md](architecture/data-model.md) の `media` に `type = 'video'` と `duration_ms`（`0017`）、[routes.md](architecture/routes.md) に `/reels/create` と `requestReelVideoUpload`・`createReel`・`listReels`、[conventions.md](architecture/conventions.md) に `ReelView`・リールの上限を足した。
* **Creation**: [ADR-0081](adr/0081-visibility-is-decided-by-one-shared-condition.md)（可視性は 1 つの共通の条件で判定する）を追加し、ブロック（#64）で [data-model.md](architecture/data-model.md) の `blocks`、[routes.md](architecture/routes.md) の `/accounts/blocked` と 3 つの処理、[conventions.md](architecture/conventions.md) のブロックの上限を決めて書いた。
* **Creation**: [ADR-0078](adr/0078-web-push-on-web-crypto-with-allowed-origins.md)（Web Push は依存を足さず Web Crypto で RFC 8291 と RFC 8292 を実装し、届け先は許可した origin だけにする）を追加し、`push_subscriptions` と購読の 3 つの処理・上限・VAPID の鍵の設定を [data-model.md](architecture/data-model.md)・[routes.md](architecture/routes.md)・[conventions.md](architecture/conventions.md)・[overview.md](architecture/overview.md)・[local-development.md](guides/local-development.md) に書いた（#61）。

## 2026-11-30
* **Creation**: [製品名「Mado」の商標の検索](research/trademark-2026-11-30.md)（J-PlatPat。第 9 類に登録 1 件、第 9 類・第 42 類に出願 1 件、第 45 類は 0 件）と、[ADR-0077](adr/0077-product-name-mado.md)（製品名を Mado に確定し、仮称の表記を外す。決定者はユーザー）を追加した（#29）。

## 2026-11-26
* **Creation**: [ADR-0076](adr/0076-service-worker-caches-only-the-offline-notice.md)（Service Worker はオフラインの案内の画面だけをキャッシュし、ページと API の応答は保存しない）を追加し、ホーム画面に追加できる PWA の manifest・アイコン・`sw.js`・案内の画面を足した（#52）。
* **Creation**: [EPIC #7 MVP の品質の総合試験（3 回目）](test-reports/epic-0007-mvp-quality-r3.md)（PASS。#132 の後の 5d90708 で 6 つの AC が全て PASS）と画面の写真・記録（`test-reports/evidence/epic-0007-r3/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Update**: DM の最初の一歩（#60）で、[data-model.md](architecture/data-model.md) の M4 に `conversations` / `conversation_members` / `messages` の列・制約・索引を決めて書き、[routes.md](architecture/routes.md) に DM の 6 つの処理、[conventions.md](architecture/conventions.md) に `MessageView` / `ConversationSummary`・メッセージの上限・`sendMessage` の再送を足した。

## 2026-11-25
* **Creation**: [ADR-0074](adr/0074-inline-blur-placeholder-only-for-the-priority-photo.md)（ぼかしの PNG は優先読み込みの写真だけに埋め込み、ほかは ThumbHash の平均の色にする）を追加した（#132）。

## 2026-11-24
* **Creation**: [EPIC #87 見た目の総合試験（4 回目）](test-reports/epic-0087-visual-r4.md)（PASS。340dff7 で #130 の後の 11 の AC と、30 字の利用者名・200 字のファイル名の長い文字の確認が全て PASS）と画面の写真・記録（`test-reports/evidence/epic-0087-r4/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #110 ハーネスの改善の総合試験（3 回目）](test-reports/epic-0110-harness-r3.md)（AC-2 が PASS。E2E の干渉を #131 に起票）と記録（`test-reports/evidence/epic-0110-r3/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [ADR-0073](adr/0073-e2e-that-write-the-whole-db-run-alone-last.md)（DB の全体に書き込む E2E は `*.exclusive.spec.ts` にして、exclusive の project で最後に単独で走らせる）を追加し、[verify.md](guides/verify.md) に「DB の全体に書く E2E（exclusive）」の節を足した（#131）。
* **Creation**: [EPIC #110 ハーネスの改善の総合試験（2 回目）](test-reports/epic-0110-harness-r2.md)（AC-2 を除き PASS）と記録（`test-reports/evidence/epic-0110-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [ADR-0072](adr/0072-main-checkout-tracks-the-integration-branch.md)（main checkout は統合ブランチの上にいて、`scripts/harness-drift.mjs` が SessionStart でハーネスの差を知らせる）を追加し、[verify.md](guides/verify.md) に書いた（#129）。
* **Creation**: [EPIC #110 ハーネスの改善の総合試験](test-reports/epic-0110-harness.md)（FAIL。AC-5・AC-6 が FAIL、AC-2 は判定できず）と記録（`test-reports/evidence/epic-0110/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [ADR-0068](adr/0068-ci-shards-e2e-four-ways.md)（CI の E2E を 4 つの shard の job に分けて verify と同時に流す。`verify.mjs` に `--skip` を足す）を追加し、[verify.md](guides/verify.md) に書いた（#119）。
* **Creation**: [ADR-0070](adr/0070-local-e2e-keeps-traces-of-failures.md)（手元の E2E も、落ちたテストの trace を `retain-on-failure` で残す）を追加し、[verify.md](guides/verify.md) に trace の見方を足した（#123）。
* **Creation**: [EPIC #87 見た目の総合試験（3 回目）](test-reports/epic-0087-visual-r3.md)（PASS。5066666 で #125・#126・#127 により 2 回目の AC-10 の 3 原因が消え、11 の AC が全て PASS）と画面の写真・記録（`test-reports/evidence/epic-0087-r3/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [ADR-0066](adr/0066-visual-pbis-test-long-text-at-narrow-width.md)（見た目の PBI は、狭い画面で長い利用者の文字の配置を AC にする）を追加し、[issue-authoring.md](../.claude/rules/issue-authoring.md) に「見た目の PBI」の節を足した（#118）。
* **Creation**: [ADR-0063](adr/0063-slot-reset-waits-for-garage-to-drain.md)（スロットの `reset` と `drop` は、Garage の削除の後始末（MklTodo）が 500 未満になるまで待って戻る。`status` で MklTodo と GcTodo を見る）を追加し、[local-development.md](guides/local-development.md) に「Garage が重い」を足した（#117）。
* **Creation**: [EPIC #87 見た目の総合試験（2 回目）](test-reports/epic-0087-visual-r2.md)（FAIL。916efbc で 1 回目の「続きを読む」は直り、AC-10 は別の 3 原因で FAIL。他の 10 の AC は PASS）と画面の写真・記録（`test-reports/evidence/epic-0087-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた（#87）。
* **Creation**: [ADR-0064](adr/0064-docs-log-merges-as-union.md)（`docs/log.md` は `.gitattributes` の `merge=union` で統合し、日付の見出しの直下への別々の追記を rebase で衝突させない）を追加し、[issue-authoring.md](../.claude/rules/issue-authoring.md) の追記だけの共有ファイルの段落を合わせた（#113）。
* **Creation**: [ADR-0067](adr/0067-red-integration-ci-comes-first.md)（統合ブランチの CI が赤いときは、ほかの作業より先に直す。`scripts/ci-gate.mjs` で機械的に確かめる）を追加した（#115）。
* **Creation**: [ADR-0065](adr/0065-agent-reports-carry-rc-and-result-lines.md)（サブエージェントの報告は、確認ごとに rc の行と結果の行を写し、道具が起動しなければ止まる）を追加した（#114）。
* **Creation**: [EPIC #87 見た目の総合試験](test-reports/epic-0087-visual.md)（1 回目、FAIL。AC-10 のホームの「続きを読む」の target-size）と画面の写真を追加し、[test-reports/index.md](test-reports/index.md) に載せた（#87）。
* **Creation**: [ADR-0069](adr/0069-e2e-signs-in-through-the-harness.md)（E2E は、サインアップを確かめない場面では E2E 用の窓口の `seedSession` でログイン済みのユーザーを用意する）を追加した（#116）。
* **Creation**: [ADR-0062](adr/0062-verify-runs-one-at-a-time-and-records-head.md)（verify は同じマシンで一度に 1 つだけ走り、確かめた HEAD を出力に残す）を追加し、[verify.md](guides/verify.md) に「同時に流したとき・確かめた commit」を足した（#111）。
* **Update**: [verify.md](guides/verify.md) の「結合テストの時間の予算」に、CI の verify の job が `fetch-depth: 0` で取るので `int-budget` が PR で変わった結合テストだけを測ることを足した。job の上限は 20 分から 30 分にした（#109）。

## 2026-11-23
* **Creation**: [ADR-0060](adr/0060-tests-clean-their-objects-and-slot-empties-buckets-in-parallel.md)（結合テストはスロットのバケットに作ったファイルを消して終わり、`slot.mjs` はバケットを 32 本並べた DELETE で空にする）を追加し、[local-development.md](guides/local-development.md) の `reset` / `drop` の行を合わせた（#108）。
* **Creation**: [ADR-0058](adr/0058-seed-integration-test-runs-in-its-own-verify-step.md)（結合テストの seed は他の結合テストと重ねず、verify の別の手順 `integration-seed` で後から流す）と [ADR-0059](adr/0059-integration-tests-stay-within-a-quarter-of-their-timeout.md)（結合テストは単独で上限の 25% 以内。verify の `int-budget` で変わったファイルを測る）を追加し、[verify.md](guides/verify.md) の表と「結合テストの時間の予算」を合わせた（#107）。
* **Creation**: [ADR-0061](adr/0061-create-modal-intercepts-from-a-root-modal-slot.md)（作成のモーダルは、ルートのレイアウトの `modal` スロットの intercepting route で開く。`[username]` の下では `/create` が username として解決され後ろのプロフィールが消えるため）を追加し、[routes.md](architecture/routes.md) の `/create` を合わせた（#92）。
* **Creation**: [ADR-0057](adr/0057-slice-index-exports-no-client-components.md)（slice の入口 `index.ts` は `'use client'` の部品を公開せず、画面の部品は `ui/index.ts` から公開する。[ADR-0053](adr/0053-slice-may-add-ui-entry-to-keep-components-out-of-index.md) を置き換える）を追加し、[conventions.md](architecture/conventions.md) の slice の節を合わせた（#106）。
* **Creation**: [管理者の手順](guides/admin.md)（管理者を作るコマンド、`/admin` の削除、削除は取り消せないこと）を追加し、[guides/index.md](guides/index.md) に載せた（#39）。
* **Update**: [routes.md](architecture/routes.md) に `adminDeletePost`・`adminDeleteUser`・`listAdminPosts`・`listAdminUsers` と画面 `/admin` を、[data-model.md](architecture/data-model.md) に `admin_actions` の制約と索引を書いた（#39）。
* **Update**: [ADR-0056](adr/0056-ui-follows-measured-web-reference-under-own-brand.md)（UI の値は実測した参照の Web 版に従い、ブランドの色と形は自前のままにする）を追加し、[design-system.md](architecture/design-system.md) のトークン・色の使い方の決まり・アイコンの線の太さを参照の値に更新した（#88）。
* **Creation**: [Web 版の画面の参照値と今のアプリとの差](research/web-ui-reference.md)（ログインしていない公開ページの実測と参照自身の CSS 変数から、骨格・ホーム・プロフィール・投稿・ログインの寸法と色を今のアプリと比べた調査）を追加し、[research/index.md](research/index.md) に載せた。
* **Creation**: [ADR-0055](adr/0055-e2e-invite-required-by-request-header.md)（E2E のサーバーは招待コードを必須にせず、E2E 専用のリクエストヘッダーで、そのリクエストだけ必須にする）を追加した（#38）。
* **Update**: [routes.md](architecture/routes.md) に `createInvite`・`listInvites`・`revokeInvite` と画面 `/admin/invites` を足し、`signUp` の `inviteCode`（`INVITE_REQUIRED` が `true` のとき必須）を書いた（#38）。

## 2026-11-22
* **Creation**: [EPIC #11 の総合試験のレポート（2 回目）](test-reports/epic-0011-notifications-r2.md)（PASS。ADR-0048 によるやり直し。5807758 で、#86 のバッジの位置・クリック・名前を含む 5 つの AC を実ブラウザで確かめた）と、その写真・記録（`test-reports/evidence/epic-0011-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #12 の総合試験のレポート（2 回目）](test-reports/epic-0012-bookmarks-r2.md)（PASS。統合ブランチ m3/phase2 の 62cc427 で、未読バッジ・ストーリー・共通の投稿カードが入ったあとの再試験。4 つの AC を満たし、未読の通知があるアカウントで axe の違反は 0 件）と、その写真・記録（`test-reports/evidence/epic-0012-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #9 の総合試験のレポート（2 回目）](test-reports/epic-0009-stories-r2.md)（PASS。統合ブランチ m3/phase2 の 80aa192 で、#84 の修正により閉じたあとのトレイが再読み込みなしで更新されることを、3 つの閉じ方を各 3 回で確かめた）と、その写真・記録（`test-reports/evidence/epic-0009-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #10 の総合試験のレポート（2 回目）](test-reports/epic-0010-discovery-r2.md)（PASS。統合ブランチ m3/phase2 の 80aa192 で、未読バッジ・保存ボタンが入ったあとの再試験。5 つの AC を満たし、未読の通知があるアカウントで axe の違反は 0 件）と、その写真・記録（`test-reports/evidence/epic-0010-r2/`）を足した。
* **Creation**: [EPIC #9 の総合試験のレポート（1 回目）](test-reports/epic-0009-stories.md)（FAIL。統合ブランチ m3/phase2 の c81288b で、AC-1・3・4・5 は満たし、AC-2 は閉じたあとのトレイが古いまま）と、その写真・記録（`test-reports/evidence/epic-0009/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Update**: [conventions.md](architecture/conventions.md) の「削除」を、日次のジョブ `upload-orphan-sweep` が参照されない古いアップロードを消す内容にし、[data-model.md](architecture/data-model.md) に `job_cursors` を足した（#77）。
* **Creation**: [EPIC #11 の総合試験のレポート（1 回目）](test-reports/epic-0011-notifications.md)（PASS。統合ブランチ m3/phase2 の 19648d3 で、いいねの通知が 5 秒以内（6 回の実測は最大 3,026 ms）、切断からの復帰、配信を塞いだときのポーリング、90 日の削除、他人の通知の非表示と axe・キーボードの 5 つの AC が満たされた）と、その写真・記録（`test-reports/evidence/epic-0011/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Update**: [data-model.md](architecture/data-model.md) の「notifications」に、作成から 90 日を過ぎた行を日次のジョブ `notification-cleanup` が消すことを足した（#59）。
* **Creation**: [ADR-0050](adr/0050-notifications-via-sse-with-d1-checks.md)（通知は SSE で画面へ押し出し、サーバーは 3 秒ごとに D1 を確認する。Durable Objects は使わない）と[調査](research/notification-realtime.md)を追加し、[routes.md](architecture/routes.md)（`streamNotifications`）と [overview.md](architecture/overview.md)（`/api/notifications/stream`）を更新した（#58）。
* **Creation**: [EPIC #12 の総合試験のレポート](test-reports/epic-0012-bookmarks.md)（1 回目、PASS。3fa2347 で 4 つの AC が満たされ、保存済みタブは本人だけに出る）と、その写真・記録（`test-reports/evidence/epic-0012/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Update**: 保存（#51）に合わせて、[data-model.md](architecture/data-model.md) の「bookmarks」を `migrations/0010_bookmarks.sql` と索引 `bookmarks_user_created_post_idx` のとおりにし、[routes.md](architecture/routes.md) に `savePost`・`unsavePost`・`listSavedPosts` と `/[username]?tab=saved` を、[conventions.md](architecture/conventions.md) の `PostView` に `savedByMe` を足した。
* **Creation**: [EPIC #10 の総合試験のレポート（1 回目）](test-reports/epic-0010-discovery.md)（PASS。統合ブランチ m3/phase2 の dd2bdeb で、ユーザー検索・ハッシュタグ・発見タブ・未ログインの導線・キーボードの 5 つの AC が満たされ、`%` `_` の文字どおりの検索と 7 日の窓の境界を確かめた）と、その写真・記録（`test-reports/evidence/epic-0010/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Update**: [routes.md](architecture/routes.md)（`listExplorePosts`）、[conventions.md](architecture/conventions.md)（発見の一覧のカーソル）、[overview.md](architecture/overview.md)（`/explore` のルートのファイル）を足し、下部ナビの「検索」の行き先を `/explore` にした（#57）。
* **Creation**: [ADR-0049](adr/0049-scheduled-jobs-run-from-cron-trigger-in-a-custom-worker-entry.md)（定期ジョブは Cron Trigger から `src/worker.mjs` で起動し、Worker と Node で同じコードを動かす）を追加し、[overview.md](architecture/overview.md)・[conventions.md](architecture/conventions.md)・[local-development.md](guides/local-development.md) を更新した（#56）。
* **Update**: [routes.md](architecture/routes.md)（`searchUsers`）、[conventions.md](architecture/conventions.md)（ユーザー検索の上限）、[overview.md](architecture/overview.md)（`/explore/search` のルートのファイル）を足した（#48）。
* **Update**: ストーリーのビューア（#55）に合わせて [routes.md](architecture/routes.md)（`getStoryReel`・`markStoryViewed`・`listStoryViewers`、`/stories/[username]` がモーダルで重なること）と [overview.md](architecture/overview.md)（ルートのファイルの場所）を更新した。
* **Update**: [data-model.md](architecture/data-model.md)（`stories`・`story_views` の列・制約・索引を `migrations/0007_stories.sql` のとおりに）、[routes.md](architecture/routes.md)（`requestStoryUpload`・`createStory`）、[conventions.md](architecture/conventions.md)（ストーリーの上限）、[overview.md](architecture/overview.md)（`/stories/create`）を更新した（#47）。
* **Update**: ハッシュタグ（#49）に合わせて [data-model.md](architecture/data-model.md)・[routes.md](architecture/routes.md)（`listTagPosts`、`createPost` のタグ）・[conventions.md](architecture/conventions.md)（`PostTile`、タグの上限、カーソル）・[overview.md](architecture/overview.md)・[local-development.md](guides/local-development.md)（`backfill-hashtags`）を更新した。
* **Creation**: [ADR-0053](adr/0053-slice-may-add-ui-entry-to-keep-components-out-of-index.md)（他の slice の処理が import する `index.ts` に部品を載せられない slice は、ルートが使う入口 `ui/index.ts` を別に持てる。[ADR-0014](adr/0014-code-in-feature-slices.md) の入口を狭める）を追加した（#50）。
* **Update**: 通知（#50）に合わせて、[data-model.md](architecture/data-model.md) の「notifications」に制約・索引・部分 UNIQUE（`migrations/0009`）を書き、[routes.md](architecture/routes.md) の「サーバーの処理」に `listNotifications`・`getUnreadNotificationCount`・`markNotificationsRead` を、[overview.md](architecture/overview.md) の表に `/notifications` を足した。
* **Creation**: [ADR-0052](adr/0052-phase-2-before-cloudflare-publication.md)（マイルストーンの順番を M1 → M3 → M2 → M4 に変える）を追加し、[ADR-0013](adr/0013-four-milestones-local-mvp-then-cloudflare.md) を置き換えにした。
* **Creation**: [EPIC #1 の総合試験のレポート（3 回目）](test-reports/epic-0001-dev-foundation-r3.md)（PASS。ADR-0048 によるやり直しで、#78・#83 の後も 7 つの AC が満たされ、`slot.mjs drop` がサーバーを子ごと止めることを実地で確かめた）と、その写真・記録（`test-reports/evidence/epic-0001-r3/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Update**: [local-development.md](guides/local-development.md) のスロットの手順に、`drop`・`reset` がスロットのポートで待ち受けるプロセスを子ごと止めることを書いた（#83）。
* **Creation**: [EPIC #3 の総合試験のレポート（3 回目）](test-reports/epic-0003-profile-r3.md)（PASS。#80 の修正 ADR-0054 の後、5 つの AC が満たされ、ハイドレーション前に選んだアイコンが読み込み後にプレビューへ入り保存できることを JS を止めた状態と Slow 3G で確かめた）と、その写真・記録（`test-reports/evidence/epic-0003-r3/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #4 の総合試験のレポート（5 回目）](test-reports/epic-0004-post-create-detail-r5.md)（PASS。#80 の修正 ADR-0054 の後、6 つの AC が満たされ、ハイドレーション前に選んだ写真が読み込み後に一覧に入ることを JS を止めた状態と Slow 3G で確かめた）と、その写真・記録（`test-reports/evidence/epic-0004-r5/`）を追加した。
* **Creation**: [ADR-0054](adr/0054-pick-up-files-chosen-before-hydration-on-mount.md)（ハイドレーション前に選ばれたファイルはマウント時に取り込み、選択は無効にしない）を追加し、[conventions.md](architecture/conventions.md)「ハイドレーション」に取り込みの決まりを足した（#80）。
* **Creation**: [e2e/keyboard.spec.ts:34 の落ち方の調査](research/e2e-keyboard-photo-pick-under-load.md)（#78。ハイドレーション前に選んだ写真が捨てられる不具合を `holdScripts` で決定的に再現。CPU の遅延 100 回では自然に再現せず）を追加した。
* **Creation**: [EPIC #4 の総合試験のレポート（4 回目）](test-reports/epic-0004-post-create-detail-r4.md)（PASS。バグ #76 の修正 42d6e49..265411e の後、6 つの AC が満たされ、投稿・コメントの削除ダイアログの focus の懸念が解消した）と、その写真・記録（`test-reports/evidence/epic-0004-r4/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #7 の総合試験のレポート（2 回目）](test-reports/epic-0007-mvp-quality-r2.md)（PASS。ADR-0048 によるやり直しで、リファクタ 52a1ddb..836c2e6 の後も 6 つの AC が満たされ、性能の基準は全て以内、4 つのモーダルのフォーカストラップも変わらない）と、その写真・記録（`test-reports/evidence/epic-0007-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #6 の総合試験のレポート（2 回目）](test-reports/epic-0006-reactions-like-comment-r2.md)（PASS。ADR-0048 によるやり直しで、リファクタ 52a1ddb..836c2e6 の後も 7 つの AC が満たされ、いいねした人 45 人・コメント 45 件のページ送りに重複・抜けは無く、2 つのダイアログのフォーカスと JS 無しのフォームも変わらない）と、その写真・記録（`test-reports/evidence/epic-0006-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #5 の総合試験のレポート（2 回目）](test-reports/epic-0005-follow-feed-r2.md)（PASS。ADR-0048 によるやり直しで、リファクタ 52a1ddb..836c2e6 の後も 7 つの AC が満たされ、フィード 48 件・フォロー中一覧 100 件のページ送りに重複・抜けは無く、JS 無しのフォームの動きも変わらない）と、その写真・記録（`test-reports/evidence/epic-0005-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #4 の総合試験のレポート（3 回目）](test-reports/epic-0004-post-create-detail-r3.md)（PASS。ADR-0048 によるやり直しで、リファクタ 52a1ddb..836c2e6 の後も 6 つの AC が満たされた。削除の失敗後に focus が一度 body に落ちる軽微な挙動を記録）と、その写真・記録（`test-reports/evidence/epic-0004-r3/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #3 の総合試験のレポート（2 回目）](test-reports/epic-0003-profile-r2.md)（PASS。ADR-0048 によるやり直しで、リファクタ 52a1ddb..836c2e6 の後も 5 つの AC が満たされ、28 件のグリッドの無限スクロールに重複・抜けは無い）と、その写真・記録（`test-reports/evidence/epic-0003-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #2 の総合試験のレポート（2 回目）](test-reports/epic-0002-account-signup-login-r2.md)（PASS。ADR-0048 によるやり直しで、リファクタ 52a1ddb..836c2e6 の後も 5 つの AC が満たされ、ログアウト後に古いセッションは残らない）と、その写真・記録（`test-reports/evidence/epic-0002-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [ADR-0048](adr/0048-tick-ac-on-evidence-and-retest-epics-after-later-changes.md)（確かめた AC はその場で issue のチェックを付け、PASS した EPIC の画面に後から触れたら総合試験をやり直す）を追加した。
* **Creation**: [EPIC #7 の総合試験のレポート](test-reports/epic-0007-mvp-quality.md)（1 回目、PASS）と、その写真・記録（`test-reports/evidence/epic-0007/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #5 の総合試験のレポート](test-reports/epic-0005-follow-feed.md)（1 回目、PASS）と、その写真・記録（`test-reports/evidence/epic-0005/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Update**: [design-system.md](architecture/design-system.md) に「アクセシビリティ」の節（検査の一覧と、直した違反の規則・画面・箇所）を足した（#46）。
* **Creation**: [EPIC #4 の総合試験のレポート（2 回目）](test-reports/epic-0004-post-create-detail-r2.md)（PASS。#74 の修正で「削除」の警告が消えた。「いいねした人」の一覧を開く手順を足した）と、その写真・記録（`test-reports/evidence/epic-0004-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #6 の総合試験のレポート](test-reports/epic-0006-reactions-like-comment.md)（1 回目、PASS）と、その写真・記録（`test-reports/evidence/epic-0006/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。

## 2026-11-21
* **Creation**: [性能の計測のレポート](test-reports/perf-2026-11-21.md)（#45。全ての基準以内。初期 JS を 183,451 → 150,208 バイトに修正）と [ADR-0046](adr/0046-performance-budget-in-verify-and-ci.md)（性能の基準を `THRESHOLDS` に定め、初期 JS は verify の `perf-budget`、他は `--with-perf` と CI の `perf` の job で検査する）を追加し、[verify.md](guides/verify.md) に新しい手順を載せた。
* **Creation**: [EPIC #4 の総合試験のレポート](test-reports/epic-0004-post-create-detail.md)（1 回目、FAIL。投稿詳細の「削除」でコンソールに警告 1 件）と、その写真・記録（`test-reports/evidence/epic-0004/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #3 の総合試験のレポート](test-reports/epic-0003-profile.md)（1 回目、PASS。ヘッダーのアイコンの `alt=""` は隣に名前がある飾りとして正しい、と Director が判定）と、その写真・記録（`test-reports/evidence/epic-0003/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [EPIC #1 の総合試験のレポート（2 回目）](test-reports/epic-0001-dev-foundation-r2.md)（PASS。#72 の修正で AC-6 が満たされた）と、その写真・記録（`test-reports/evidence/epic-0001-r2/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [ADR-0043](adr/0043-profile-grid-modal-by-intercepting-route.md)（プロフィールのグリッドからのモーダルは intercepting routes と parallel routes）を追加し、[routes.md](architecture/routes.md) に載せた（#41）。
* **Creation**: [EPIC #2 の総合試験のレポート](test-reports/epic-0002-account-signup-login.md)（1 回目、PASS。AC-4 の Secure は ADR-0030 により https のときだけで、結合テストで確かめた）と、その写真・記録（`test-reports/evidence/epic-0002/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Creation**: [ADR-0045](adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md)（chrome-devtools の MCP が使えないとき、epic-tester は画面ありの Google Chrome を CDP で操作して総合試験を行う。EPIC #1 の総合試験で MCP のプロファイルが別のセッションに握られていた）を追加し、`.claude/rules/delivery.md` §5 と `.claude/agents/epic-tester.md` を直した。
* **Creation**: [EPIC #1 の総合試験のレポート](test-reports/epic-0001-dev-foundation.md)（1 回目、FAIL。AC-6 の原因はバグの PBI #72）と、その写真・記録（`test-reports/evidence/epic-0001/`）を追加し、[test-reports/index.md](test-reports/index.md) に載せた。
* **Update**: [conventions.md](architecture/conventions.md) に「D1 の 1 つの文の上限」（バインド変数は 100 個まで。複数行の INSERT は分ける）を足した（#34 で見つかった制約）。
* **Update**: コメントと返信（#35）に合わせて、[data-model.md](architecture/data-model.md) の「comments」に `client_request_id`（NULL 可・UNIQUE `(author_id, client_request_id)`。`migrations/0006`）と `comment_count` の増減の決まりを書き、[routes.md](architecture/routes.md) の `addComment`・`listReplies`・`deleteComment` の入力と結果を具体にし、`/e2e-harness/db` の操作にコメントを足した。
* **Creation**: [ADR-0041](adr/0041-e2e-setup-writes-go-through-the-app.md)（E2E の準備の書き込みは、テストのプロセスから D1 の SQLite を直接書かず、アプリの `/e2e-harness/db` を通す。SQLITE_BUSY で並列の E2E が落ちていた）を追加し、[routes.md](architecture/routes.md) に載せた（#32）。
* **Creation**: [ADR-0039](adr/0039-like-counter-moves-by-changes-in-one-db-batch.md)（いいねの件数は 1 つの `db.batch` の中で `changes()` だけ増減。件数はダイアログを開くボタン）を追加した（#34）。
* **Creation**: [ADR-0037](adr/0037-serve-local-media-from-garage-web-endpoint.md)（ローカルの画像は Garage のウェブ用エンドポイント 3912 から別 origin で配信。[ADR-0023](adr/0023-slots-with-garage-and-d1-files.md) を置き換え）を追加し、[overview.md](architecture/overview.md)・[ローカル開発の手順](guides/local-development.md) を更新した（#20）。
* **Update**: [conventions.md](architecture/conventions.md) の「認証とセッション」に、ログインが要る全ての処理と読み出しで `requireUser()` を呼ぶ決まりを足した（#26 のセキュリティレビュー）。
* **Creation**: [ADR-0029](adr/0029-signup-writes-rows-in-one-db-batch.md)（サインアップは 1 つの `db.batch`）、[ADR-0030](adr/0030-better-auth-session-and-rate-limit-rules.md)（認証の規則を引き継ぎ、セッション 30 日・延長なし・`email_verified`。[ADR-0020](adr/0020-better-auth-with-pbkdf2.md) を置き換え）、[ADR-0031](adr/0031-login-only-screens-in-app-route-group.md)（ログイン必須の画面は `(app)`）を追加し、[data-model.md](architecture/data-model.md)・[conventions.md](architecture/conventions.md)（項目ごとの文言・`toErrorResponse`・`charLength`・`consume`・`checkUsername` の制限）・[overview.md](architecture/overview.md) を更新した（#26）。
* **Creation**: [ADR-0027](adr/0027-ci-runs-verify-and-docs-check.md)（CI は 1 つの job で verify を流し、docs の検査は依存の無い `scripts/check-docs.mjs`）を追加し、[guides/verify.md](guides/verify.md) に `docs` の手順・docs の検査・CI の節を足した（#22）。
* **Creation**: [ADR-0023](adr/0023-slots-with-garage-and-d1-files.md)（compose は Garage だけ、スロットは D1 のファイル・バケット・.dev.vars）と [guides/](guides/)（[ローカル開発の手順](guides/local-development.md)）を追加し、[ADR-0008](adr/0008-share-one-compose-stack-with-a-slot-per-worktree.md) を置き換えた（#20）。
* **Creation**: [ADR-0026](adr/0026-csp-with-nonce-from-proxy-and-headers-file.md)（CSP は `src/proxy.ts` の nonce と `public/_headers`）を追加した（#25）。
* **Creation**: [architecture/design-system.md](architecture/design-system.md)（トークン・自作のロゴとアイコン・禁止語・色の使い方・画面の骨格）を追加し、[architecture/index.md](architecture/index.md) に載せた（#24）。
* **Creation**: アプリの雛形（Next.js + OpenNext、Vitest、Playwright、ESLint、Prettier）と `scripts/verify.mjs`、[guides/verify.md](guides/verify.md)、[ADR-0024](adr/0024-verify-command-and-coverage-gate.md)（verify の手順とカバレッジの基準）を追加し、[conventions.md](architecture/conventions.md) の「テスト」に `scripts/**/*.test.ts` とカバレッジの基準を足した（#19）。
* **Creation**: [research/](research/)（[技術スタックの選定の調査](research/stack-selection.md)）と [architecture/overview.md](architecture/overview.md)（全体の図・環境変数・コマンド名・ルートのファイルの場所・後続の PBI への確定表）を追加した（#18）。
* **Creation**: [ADR-0018](adr/0018-nextjs-on-workers-via-opennext.md)（Next.js を OpenNext で Workers に）、[ADR-0019](adr/0019-d1-and-drizzle.md)（D1 と Drizzle）、[ADR-0020](adr/0020-better-auth-with-pbkdf2.md)（Better Auth と PBKDF2）、[ADR-0021](adr/0021-browser-made-webp-and-presigned-put.md)（ブラウザの WebP と署名付き PUT、Garage）、[ADR-0022](adr/0022-testing-ui-and-package-management.md)（Vitest・Playwright・Tailwind・Radix・Node.js 26・pnpm 12）を追加した。
* **Update**: [ADR-0021](adr/0021-browser-made-webp-and-presigned-put.md) に署名付き PUT の型と大きさの固定・配信のオリジンの分離・`HEAD` の検査を、[ADR-0020](adr/0020-better-auth-with-pbkdf2.md) に反復の外れの承知・pepper・レート制限を足し、[routes.md](architecture/routes.md) と [conventions.md](architecture/conventions.md) を合わせた（#18 のレビューの指摘）。
* **Update**: ADR-0020 に定数時間の verify、ADR-0021 に公開配信と R2 の長さの強制の既知の限界を足した（#18 のセキュリティレビューの低の指摘）。
* **Update**: ADR-0021 にキーの所有の検査と `HEAD` の限界、ADR-0020 に IP の取り方・メール単位の制限・`Secure` Cookie、overview.md に `AUTH_PEPPER` を足した（#18 のセキュリティレビュー 2 回目の指摘）。
* **Update**: [data-model.md](architecture/data-model.md) に DB の型の対応を、[routes.md](architecture/routes.md) と [conventions.md](architecture/conventions.md) に [overview.md](architecture/overview.md) への参照を足した。
* **Creation**: [ADR-0017](adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)（M1 を統合ブランチ `m1/local-mvp` に入れ、main への PR を 1 つ出す）を追加した。
* **Creation**: [architecture/](architecture/)（[データモデル](architecture/data-model.md)・[URL とサーバーの処理](architecture/routes.md)・[実装の共通の決まり](architecture/conventions.md)）を追加した。
* **Creation**: [ADR-0015](adr/0015-pbis-follow-the-global-write-pbi-standard.md)（PBI をグローバルの write-pbi の水準で書く）と [ADR-0016](adr/0016-typescript-and-react.md)（TypeScript と React）を追加し、PBI 51 と EPIC 17 の本文を書き直した。

## 2026-11-20
* **Creation**: 企画書から GitHub の Milestone 4 つ・EPIC 17・PBI 51 を起票し、その前提として [ADR-0013](adr/0013-four-milestones-local-mvp-then-cloudflare.md)（マイルストーンの組み直し）と [ADR-0014](adr/0014-code-in-feature-slices.md)（機能の slice）を追加した。
* **Creation**: [ADR-0012](adr/0012-epic-integrated-test-in-real-browser.md)（EPIC の総合試験を実ブラウザで行う）と [test-reports/](test-reports/) を追加した。
* **Creation**: `docs/` を OKF v0.3 のバンドルとして作成した（[ADR-0002](adr/0002-docs-as-okf-v0-3-bundle.md)）。
* **Creation**: [企画書](proposal/)（PDF・HTML の原本・ビルド用スクリプト）を追加した。
* **Creation**: [ADR-0001](adr/0001-record-architecture-decisions.md) から [ADR-0011](adr/0011-deploy-to-cloudflare-free-tier-first.md) を追加した。
