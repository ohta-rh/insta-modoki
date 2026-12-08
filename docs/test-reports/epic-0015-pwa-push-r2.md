---
type: TestReport
title: EPIC #15 PWA とプッシュ通知の総合試験（2 回目）
description: f008c1e（m4/phase3）で、EPIC #15 の 5 つの受け入れ条件をヘッドレスの Google Chrome 158 でやり直した（ADR-0048、ADR-0096、ADR-0097）。AC-3 の OS 通知を押す操作だけ人の操作が要るため未実施、他は PASS。
tags: [epic-test]
---

# EPIC #15 PWA とプッシュ通知の総合試験（2 回目）

## 対象

- EPIC: [#15](https://github.com/ohta-rh/insta-modoki/issues/15)（子 PBI #52・#61・#103）。前回: [epic-0015-pwa-push.md](epic-0015-pwa-push.md)（PASS）
- 試験した commit: `f008c1e3b0f929fbe4624a0bc98c3d12abecec0a`（統合ブランチ `m4/phase3`、ブランチ `epic-test/batch-a`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md)）。EPIC #5・#13・#15・#16 を 1 回のビルド・1 回のアプリ起動で続けて試験した（[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）
- 日付: 2026-12-08
- スロット: 1（`http://localhost:3101`、`pnpm build`（`node scripts/heavy.mjs pnpm build`、`rc=0`）→ `PORT=3101 pnpm start --var APP_ENV:local`、初期化した空のスロット。E2E_HARNESS なし）
- OS: macOS 26.2
- ブラウザ: Google Chrome `158.0.8127.108`（`browser.version()`）、headless（`chromium.launch({ channel: 'chrome', headless: true })`、使い捨てのプロファイル。画面は出ていない）。幅は 1280（高さ 900）・768（1024）・375（812）
- 手前のアプリ（front-most app）: EPIC #5 の報告の「見つけた問題」の注を参照（EPIC #15 のやり直し 2 回は Slack → Slack）
- 再試験の要否: `node scripts/retest-needed.mjs 18d00f9 HEAD` の 1 行目は `retest-needed: 100 個の製品のファイルが変わりました`（終了コード 1）
- CI: `gh run list --commit f008c1e --json databaseId,conclusion,status` は `[{"conclusion":"success","databaseId":47996998516,"status":"completed"}]`（`rc=0`）
- データ: 利用者の作成・投稿・フォローなどは全て UI（サインアップは本物の画面。パスワードは実行時に作り、記録していない）
- 項目ごとの数値とコンソール・通信の記録: [summary.json](evidence/epic-0015-r2/summary.json)、操作の記録: [driver.log](evidence/epic-0015-r2/driver.log)

## 結果

PASS（条件つき）。AC-1・2・4・5 は PASS。AC-3 は、プッシュの送信・暗号化・ペイロードと、押した先の `/p/<id>` までを確認し、OS の通知を押す操作は **未実施（人の操作が要る）**（前回と同じで、この試験を FAIL にしない）。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 インストール | 使い捨てのコンテキストと、使い捨ての `userDataDir` の `launchPersistentContext` の両方で、ログイン画面を開き `Page.getInstallabilityErrors`・`Page.getAppManifest` を読み、`beforeinstallprompt` を待つ。`/manifest.webmanifest` とアイコンを取得 | PASS（条件）。使い捨て（シークレット相当）のコンテキストでは `in-incognito` だけが出る（その状態でインストールはできないため想定）。`userDataDir` つきでは `installabilityErrors: []`、`manifestErrors: []`、`beforeinstallprompt` は再読み込みの後に発火した。manifest は `display: standalone`、`start_url: /`、192・512・maskable 512 のアイコン（3 つとも HTTP 200）、Service Worker の scope は `/`。アドレスバーの入口そのものと、ホーム画面に追加したアプリのウィンドウを開く操作は、ヘッドレスでは出せないため **未実施** | ログイン [1280](evidence/epic-0015-r2/AC1-login-1280.png)・[768](evidence/epic-0015-r2/AC1-login-768.png)・[375](evidence/epic-0015-r2/AC1-login-375.png)、ホーム [1280](evidence/epic-0015-r2/AC1-home-1280.png)・[768](evidence/epic-0015-r2/AC1-home-768.png)・[375](evidence/epic-0015-r2/AC1-home-375.png)、[summary.json](evidence/epic-0015-r2/summary.json) の `AC1` |
| AC-2 オフライン | A でフィードを表示 → `setOffline(true)` → `/` を開く → オンラインに戻して「再読み込み」。失敗: オンラインで存在しない URL | PASS。「オフラインです」（h1）と「インターネットに接続してからもう一度お試しください」が出て、前のフィードの文字（投稿と利用者名）は出ない。復帰するとホームの元の画面に戻りフィードが出る。`caches` は `offline-v1` の `/assets/offline.html` の 1 件だけ。存在しない URL はオンラインなら HTTP 404 のまま（案内に化けない） | 前 [1280](evidence/epic-0015-r2/AC2-online-before-1280.png)・[768](evidence/epic-0015-r2/AC2-online-before-768.png)・[375](evidence/epic-0015-r2/AC2-online-before-375.png)、オフライン [1280](evidence/epic-0015-r2/AC2-offline-1280.png)・[768](evidence/epic-0015-r2/AC2-offline-768.png)・[375](evidence/epic-0015-r2/AC2-offline-375.png)、復帰 [1280](evidence/epic-0015-r2/AC2-online-again-1280.png)・[768](evidence/epic-0015-r2/AC2-online-again-768.png)・[375](evidence/epic-0015-r2/AC2-online-again-375.png)、404 [1280](evidence/epic-0015-r2/AC2-404-online-1280.png)・[768](evidence/epic-0015-r2/AC2-404-online-768.png)・[375](evidence/epic-0015-r2/AC2-404-online-375.png) |
| AC-3 プッシュ通知 | 利用者 A2 が `/notifications` のスイッチを入れる → A2 のタブを閉じる → B が A2 の投稿にいいね。スロットの偽のプッシュサービス（`http://localhost:3201`、`PUSH_ALLOWED_ORIGINS` にある）が受けた POST を RFC 8291 で復号 | 一部 PASS。ヘッドレスの Chrome（Notification の許可は `default`）には本物のプッシュサービスが無いため、購読は偽の `PushManager` で行い、送信先を偽のサービスにした（`e2e/support/push.ts` と同じ手段）。スイッチは `aria-checked=true`。B のいいねの 127ms 後にサービスへ POST が 1 件届き、`TTL: 3600`・`Content-Encoding: aes128gcm`・VAPID の `Authorization`・`Urgency: normal`。復号した中身は `title: Mado`、`body: ビー さんがあなたの投稿にいいねしました`、`url: /p/<投稿 id>`、`tag: like:<投稿 id>`。その `url` を A2 で開くと投稿詳細 `/p/<投稿 id>` が開いた。**OS の通知を押して `/p/<id>` が開く操作は未実施（人の操作が要る）**（`notificationclick` の動きは `src/shared/pwa/sw.test.ts` の単体試験にある） | 許可前 [1280](evidence/epic-0015-r2/AC3-notifications-before-1280.png)・[768](evidence/epic-0015-r2/AC3-notifications-before-768.png)・[375](evidence/epic-0015-r2/AC3-notifications-before-375.png)、許可後 [1280](evidence/epic-0015-r2/AC3-notifications-allowed-1280.png)・[768](evidence/epic-0015-r2/AC3-notifications-allowed-768.png)・[375](evidence/epic-0015-r2/AC3-notifications-allowed-375.png)、B がいいね [1280](evidence/epic-0015-r2/AC3-B-liked-1280.png)・[768](evidence/epic-0015-r2/AC3-B-liked-768.png)・[375](evidence/epic-0015-r2/AC3-B-liked-375.png)、開いた投稿 [1280](evidence/epic-0015-r2/AC3-post-opened-1280.png)・[768](evidence/epic-0015-r2/AC3-post-opened-768.png)・[375](evidence/epic-0015-r2/AC3-post-opened-375.png)、[summary.json](evidence/epic-0015-r2/summary.json) の `AC3` |
| AC-4 許可の拒否と解除 | (a) 購読を解除（スイッチを切る）した A2 に B がいいね (b) 一度も許可していない D の投稿に B がいいね (c) `Browser.setPermission` で通知を `denied` にした Chrome（`userDataDir` つき）で `/notifications` | PASS。(a) スイッチ `true` → `false`、その後の B のいいねで偽のサービスへの POST は 0 件。(b) POST は 0 件で、D のアプリ内の通知には「ビーさんがあなたの投稿にいいねしました」が出た（アプリの通知は作られる）。(c) `Notification.permission` は `denied`、スイッチは `aria-disabled="true"` で押しても `aria-checked="false"`、「ブラウザの設定で通知がブロックされています」が出た | 解除 [1280](evidence/epic-0015-r2/AC4-unsubscribed-1280.png)・[768](evidence/epic-0015-r2/AC4-unsubscribed-768.png)・[375](evidence/epic-0015-r2/AC4-unsubscribed-375.png)、解除後 [1280](evidence/epic-0015-r2/AC4-notifications-after-unsub-1280.png)・[768](evidence/epic-0015-r2/AC4-notifications-after-unsub-768.png)・[375](evidence/epic-0015-r2/AC4-notifications-after-unsub-375.png)、D のアプリ内通知 [1280](evidence/epic-0015-r2/AC4-D-in-app-notifications-1280.png)・[768](evidence/epic-0015-r2/AC4-D-in-app-notifications-768.png)・[375](evidence/epic-0015-r2/AC4-D-in-app-notifications-375.png)、拒否 [1280](evidence/epic-0015-r2/AC4-denied-1280.png)・[768](evidence/epic-0015-r2/AC4-denied-768.png)・[375](evidence/epic-0015-r2/AC4-denied-375.png) |
| AC-5 コンソールとネットワーク | 上の全画面で `console` の error / warning、`pageerror`、`requestfailed`、状態 400 以上の応答を数えた | PASS（下の節）。CSP の違反は出なかった | [summary.json](evidence/epic-0015-r2/summary.json) |

キーボード: `/notifications` で Tab は ナビ → 「その他」→ スイッチ「プッシュ通知」→ 通知の行の順に届く（`KBD.order`）。

`link[rel=preload][as=image]` の数: 未計測（グリッドの画面が無い）。

## ブラウザの状態

| 画面 | コンソールのエラー・警告 | 失敗した要求 |
|---|---|---|
| ログイン、ホーム、`/notifications`、`/p/<id>`、サインアップ、拒否の `/notifications`（利用者 A・A2・B・D・X） | 0（`pageerror` も 0） | 状態 400 以上は 0。`GET /api/notifications/stream` の `net::ERR_ABORTED`（画面遷移で中断された SSE）のみ |
| オフライン（`/` を開く） | 1（`net::ERR_INTERNET_DISCONNECTED`。こちらがネットワークを切ったことで出る） | – |
| 存在しない URL（失敗の経路として意図して開いた） | 1（404 の読み込みの記録） | 想定の 404 が 1 件 |

意図しないエラー・警告・失敗は 0 件。

## 回帰

回帰の証拠は CI（[ADR-0097](../adr/0097-epic-tests-rely-on-ci-and-retest-only-on-product-changes.md)）。試験した sha `f008c1e` の CI は run 47996998516、`conclusion: success`、`status: completed`。verify と各 PBI の E2E はこの試験では再実行していない（`未実行`: CI が同じ sha で実行済みのため）。1 回目の駆動では、AC-3 の押した先の URL の組み立てを駆動スクリプトの側で誤り（相対 URL をそのまま開いた）、AC-3 の後半と AC-4 が実行されなかった。さらに 2 回目で `addInitScript` を最初のページにしか付けておらず AC-4 の解除が効かなかったため、スクリプトを直して全体をやり直した。報告の結果は最後の駆動のもの。

後始末: `node scripts/slot.mjs drop 1` は `rc=0`、`slot 1 のポート 3101 のプロセスを 0 個止めました`（試験用のサーバーは駆動スクリプトが自分で止めたため。記録: [slot-drop.txt](evidence/epic-0005-r4/slot-drop.txt)）。`lsof -ti tcp:3101` は何も出さなかった（`rc=1`）。

## 見つけた問題

- 製品の不具合: なし。
- 未実施（人の操作が要る）: AC-3 の「OS の通知を押して `/p/<id>` が開く」。ヘッドレスの Chrome では OS の通知を押せない。
- 未実施: AC-1 のアドレスバーの入口の写真と、ホーム画面に追加したアプリのウィンドウ（ヘッドレスでは出せない。代わりに `installabilityErrors: []`・`manifestErrors: []`・`beforeinstallprompt` の発火で確かめた）。
