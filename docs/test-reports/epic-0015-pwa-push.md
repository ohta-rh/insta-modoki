---
type: TestReport
title: EPIC #15 PWA とプッシュ通知の総合試験
description: 統合ブランチ m4/phase3 の 18d00f9 で、EPIC #15 の 5 つの受け入れ条件を実ブラウザ（Google Chrome 158）で確かめた。本物の Chrome の Push サービス（FCM）で通知が 311ms で届いた。通知の「押す」操作だけは自動化できず未確認。
tags: [epic-test]
---

# EPIC #15 PWA とプッシュ通知の総合試験

## 対象

- EPIC: [#15](https://github.com/ohta-rh/insta-modoki/issues/15)（子 PBI #52・#61・#103）
- 試験した commit: `18d00f9`（統合ブランチ `m4/phase3`。[ADR-0017](../adr/0017-milestone-on-an-integration-branch-when-a-pr-is-requested.md) により `main` の代わり）
- 日付: 2026-12-04
- スロット: 2（`http://localhost:3102`。`pnpm build` → `PORT=3102 pnpm start`。`pnpm seed:demo` で利用者 30 人・投稿 300 件を投入）
- OS: macOS 26.2
- ブラウザ: Google Chrome 158.0.8127.89（安定版、画面あり）
- 操作の手段: chrome-devtools の MCP は `list_pages` が 2 回とも失敗した（`The browser is already running for .../chrome-devtools-mcp/chrome-profile`）。[ADR-0045](../adr/0045-epic-test-may-drive-headed-chrome-over-cdp.md) のとおり Playwright の `channel: 'chrome'`・`headless: false` で Chrome を操作した。ただし `launch()` の文脈（シークレット相当）では Push の購読が `AbortError: Registration failed - permission denied` になるため、使い捨ての `userDataDir` を持つ `launchPersistentContext` を使った（利用者 A・B・D は別プロファイル）。幅は 1280・768・375 に `setViewportSize` で切り替えた。
- 本物の Push サービス: 購読の endpoint の origin は `https://fcm.googleapis.com`（既定の許可リストに含まれる。指摘なし）。VAPID の鍵はスロットのものを使い、読んでいない。

## 結果

PASS（条件つき）。AC-1・2・4・5 は PASS。AC-3 は通知が本物の Chrome（FCM 経由）に 311ms で出たが、OS の通知を「押して `/p/<id>` が開く」操作は自動化できず未確認（`data.url` が `/p/<id>` の絶対 URL であることと、その URL を A で開いた画面までを確認した。`notificationclick` の動きは `src/shared/pwa/sw.test.ts` の単体試験にある）。

## 受け入れ条件

| AC | 操作 | 結果 | エビデンス |
|---|---|---|---|
| AC-1 インストール | ログイン画面を開き、`Page.getInstallabilityErrors` と `Page.getAppManifest` を読み、`beforeinstallprompt` を待つ。`--app=` で起動してアプリのウィンドウを開く | PASS。インストール可能性のエラー 0 件、manifest のエラー 0 件、`beforeinstallprompt` が発火（アドレスバーの入口の元になる条件）、`display-mode: standalone` のウィンドウで開けた。アドレスバーそのものは画面の写真に撮れない（Playwright の写真は表示領域だけ） | [ログイン 1280](evidence/epic-0015/AC1-login-1280.png) / [768](evidence/epic-0015/AC1-login-768.png) / [375](evidence/epic-0015/AC1-login-375.png)、[ホーム 1280](evidence/epic-0015/AC1-home-1280.png) / [768](evidence/epic-0015/AC1-home-768.png) / [375](evidence/epic-0015/AC1-home-375.png)、[アプリのウィンドウ](evidence/epic-0015/AC1-appwindow-1280.png)、[p1-summary.json](evidence/epic-0015/p1-summary.json) |
| AC-2 オフライン | demo でログインしフィードを表示 → オフライン → `/` を開く → オンラインに戻して「再読み込み」。失敗の経路: オンラインで存在しない URL | PASS。案内「オフラインです」が出て、前のフィードの利用者名は出ない（`offlineHasFeed: false`）。復帰するとホームの元の画面。`caches` は `offline-v1` の `/assets/offline.html` の 1 件だけ。存在しない URL はオンラインなら 404 のまま（案内に化けない） | [オフライン 1280](evidence/epic-0015/AC2-offline-1280.png) / [768](evidence/epic-0015/AC2-offline-768.png) / [375](evidence/epic-0015/AC2-offline-375.png)、[復帰 1280](evidence/epic-0015/AC2-online-again-1280.png) / [768](evidence/epic-0015/AC2-online-again-768.png) / [375](evidence/epic-0015/AC2-online-again-375.png)、[404 1280](evidence/epic-0015/AC2-404-online-1280.png) / [768](evidence/epic-0015/AC2-404-online-768.png) / [375](evidence/epic-0015/AC2-404-online-375.png) |
| AC-3 プッシュ通知 | A（demo）が `/notifications` のスイッチを入れ、実 Chrome の許可で購読（FCM）→ A のタブを閉じる → B が A の投稿にいいね → 別タブで `registration.getNotifications()` | 一部 PASS。タブを閉じたまま、いいねの 311ms 後に通知が出た（`title: Mado`、`body: 表示 <B> さんがあなたの投稿にいいねしました`、`tag: like:<postId>`、`icon: /icons/icon-192.png`、`data.url: http://localhost:3102/p/<postId>`）。`/p/<id>` を A で開くと投稿が出た。OS の通知を押す操作は未確認 | [getNotifications の出力](evidence/epic-0015/AC3-getNotifications.json)、[許可前 1280](evidence/epic-0015/AC3-notifications-before-1280.png) / [768](evidence/epic-0015/AC3-notifications-before-768.png) / [375](evidence/epic-0015/AC3-notifications-before-375.png)、[許可後 1280](evidence/epic-0015/AC3-notifications-allowed-1280.png) / [768](evidence/epic-0015/AC3-notifications-allowed-768.png) / [375](evidence/epic-0015/AC3-notifications-allowed-375.png)、[B がいいね 1280](evidence/epic-0015/AC3-B-liked-1280.png) / [768](evidence/epic-0015/AC3-B-liked-768.png) / [375](evidence/epic-0015/AC3-B-liked-375.png)、[通知の後 1280](evidence/epic-0015/AC3-notifications-after-like-1280.png) / [768](evidence/epic-0015/AC3-notifications-after-like-768.png) / [375](evidence/epic-0015/AC3-notifications-after-like-375.png)、[/p/id 1280](evidence/epic-0015/AC3-post-opened-1280.png) / [768](evidence/epic-0015/AC3-post-opened-768.png) / [375](evidence/epic-0015/AC3-post-opened-375.png) |
| AC-4 許可の拒否と解除 | (a) 許可前の A に B がいいね (b) A がスイッチを切り（行が消え）、B が別の投稿にいいね (c) 拒否にした Chrome（`Browser.setPermission`）で `/notifications` | PASS。(a)(b) とも端末の通知は 0 件（アプリ内の通知は 3 件作られた）。(c) `Notification.permission` は `denied`、スイッチは `aria-disabled="true"` で押しても `aria-checked="false"`、「ブラウザの設定で通知がブロックされています」が出た | [解除 1280](evidence/epic-0015/AC4-unsubscribed-1280.png) / [768](evidence/epic-0015/AC4-unsubscribed-768.png) / [375](evidence/epic-0015/AC4-unsubscribed-375.png)、[解除後のアプリ内通知 1280](evidence/epic-0015/AC4-notifications-in-app-after-unsub-1280.png) / [768](evidence/epic-0015/AC4-notifications-in-app-after-unsub-768.png) / [375](evidence/epic-0015/AC4-notifications-in-app-after-unsub-375.png)、[拒否 1280](evidence/epic-0015/AC4-denied-1280.png) / [768](evidence/epic-0015/AC4-denied-768.png) / [375](evidence/epic-0015/AC4-denied-375.png)、[p2-summary.json](evidence/epic-0015/p2-summary.json)、[p2.log](evidence/epic-0015/p2.log) |
| AC-5 コンソールとネットワーク | 上の全画面で `console` の error / warning、`pageerror`、`requestfailed`、状態 400 以上の応答を数えた | PASS（下の節） | [p1-summary.json](evidence/epic-0015/p1-summary.json)、[p2-summary.json](evidence/epic-0015/p2-summary.json) |

キーボード: `/notifications` で Tab を 25 回押すと、ナビ → 「その他」→ スイッチ「プッシュ通知」→ 通知の行の順に進み、スイッチに届いた（[p2.log](evidence/epic-0015/p2.log) の `tab order`）。

## ブラウザの状態

| 画面 | コンソールの error / warning | 失敗した通信 |
|---|---|---|
| ログイン・ホーム・`/notifications`・`/p/<id>`・`/demo`・サインアップ・拒否の `/notifications`（利用者 A・B・D） | 0 | `requestfailed` は `GET /api/notifications/stream` の `net::ERR_ABORTED` のみ（画面遷移で中断された通知の SSE。EPIC #16 などと同じ扱いで、アプリの失敗ではない）。状態 400 以上は 0 |
| オフライン（`/` を開く） | 1（`Failed to load resource: net::ERR_INTERNET_DISCONNECTED`。こちらがネットワークを切ったことで出る） | 上と同じ SSE の中断のみ |
| 存在しない URL（失敗の経路として意図して開いた） | 1（404 の読み込みの記録） | `GET /no-such-page-xyz` の 404 が 1 件（意図したもの） |

CSP の違反はどの画面にも出なかった。意図しないエラー・警告・失敗は 0 件。

## 回帰

補助の証拠（判定は上の実 Chrome の試験による）。

| 確認 | コマンド | 結果 |
|---|---|---|
| 子 PBI の E2E（#52 `pwa.spec.ts`、#61 `push.spec.ts`、#103 `push-delivery.spec.ts`） | `PORT=3102 node scripts/heavy.mjs pnpm exec playwright test e2e/pwa.spec.ts e2e/push.spec.ts e2e/push-delivery.spec.ts --project=chromium` | `rc=0`、`13 passed (5.3s)`（[ログ](evidence/epic-0015/regression-e2e.log)） |
| verify（全ての確認） | `PORT=3102 node scripts/verify.mjs` | `rc=0`、`verify: OK 18d00f9`（[ログ](evidence/epic-0015/regression-verify.log)） |

後始末: `node scripts/slot.mjs drop 2` は `rc=0`、`slot 2 のポート 3102 のプロセスを 5 個止めました`（試験の終わりに 1 回目）。E2E と verify のあとの 2 回目は 0 個。`lsof -ti tcp:3102` は何も出さなかった。

## 見つけた問題

- 通知の「押す」操作（`notificationclick` で `/p/<id>` が開く）は、OS の通知を自動操作できないため実ブラウザで確認できなかった。人の手で 1 回確かめるか、Director の判断で AC-3 の確認方法を「`data.url` の確認 + 単体試験」に改めてほしい。製品の不具合としては見つかっていない。
- アドレスバーのインストールのアイコンは、Playwright の写真が表示領域だけのため写真に撮れなかった。代わりに `getInstallabilityErrors` 0 件と `beforeinstallprompt` の発火、`--app=` の standalone のウィンドウで確かめた。
