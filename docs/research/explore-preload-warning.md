---
type: Research
title: 発見の画面の「先読みした画像が使われなかった」警告の再現の調査
description: EPIC #14 の総合試験で 2 回出た B の /explore の preload の警告を、幅の切り替え・画素比 1 と 2・実 Chrome・別のタブが前面・メディアの遅延・CPU の低速化で約 50 回読み込んでも再現できなかった記録。製品のコードは変えていない。2026-12-08 時点（#155）。
tags: [research, e2e, explore, preload, chrome]
status: stable
---

# 発見の画面の preload の警告の調査（#155）

2026-12-08 の調査。EPIC #14 の総合試験の 1 回目（c5b1083）と 2 回目（5e9886a、`docs/test-reports/epic-0014-safety-r2.md`（ブランチ `epic-test/14-r2`））で、B が解除後に `/explore` を開いた約 3 秒後に `The resource …/w320.webp was preloaded using link preload but not used within a few seconds` が 1 件出た。ここでは再現を試み、できなかったので「再現しない」と結論する（AC-1）。原因は特定できていない（AC-2 は「分からない」）。**製品のコードは変えていない**（推測では直さない、AC-3）。

## 警告が出る仕組み（読んだもの）

- `/explore` の画像は `src/features/post/ui/PostTileGrid.tsx:34-48` の `<img src=w320 srcSet="w320 320w, w640 640w" sizes="(min-width: 768px) 311px, 33vw">`。先頭 6 枚は `loading` なし（eager）、7 枚目から `lazy`（同ファイル 11 行目 `EAGER_TILES = 6`）。
- サーバーの描画（React 19.3.1）は、`loading="lazy"` でも `fetchPriority="low"` でも `data:` でもない `<img>` に、`<link rel="preload" as="image" imagesrcset imagesizes>` を HTML に出す（`node_modules/react-dom/cjs/react-dom-server.edge.production.js:2225-2262`）。実測でも `/explore` の HTML に 6 本（先頭 6 枚）。リンクの `imagesrcset` は `<img>` の `srcSet` と同じ 2 候補、`imagesizes` も同じ。
- Chrome の側（2026-12-08 に確認した範囲）:
  - 警告の出どころの**有力な候補**（確定ではない）: [`resource_fetcher.cc`](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/platform/loader/fetch/resource_fetcher.cc)。このファイルには「Timeout for link preloads to be used after window.onload.」とコメントされた定数と、メンバー `unused_preloads_timer_` がある。つまり、preload した資源が window の load のあと一定の時間のうちに使われないと報告する仕組みがある。ただし、読んだ範囲に**この警告の文言そのものは見つからなかった**。
  - 同じファイルの `PrintPreloadMismatch()`（「A preload for '...' is found, but is not used」）は別のメッセージで、この警告ではない。
  - 文言の出典（**二次の資料**）: [DebugBear の rel=preload の問題の解説](https://debugbear.com/blog/rel-preload-problems)。一次ではない。
- HTML の仕様: [HTML Living Standard の link 要素](https://html.spec.whatwg.org/multipage/semantics.html)で、preload のリンクの `imagesrcset` と `imagesizes` は、画像の候補とソースのサイズの決定に使われる（言い換え）。「obtain the preload resource」の候補を選ぶ手順は**読んでいない**。
- 読んでいない: MDN の rel=preload、web.dev の preload の資料、`resource_fetcher.cc` の警告を出す関数の本体。

## 試した条件（全て警告 0 件、`link[rel=preload][as=image]` の候補が `<img>` の `currentSrc` と一致）

アプリは `pnpm build` した `pbi/155`（fafc031）を `PORT=3104` で動かし、9 件の投稿（実ファイル、いいね数はスロットで最多）を作って、新しい利用者で開いた。各行の件数は `/explore` を開いた回数、観測は開いたあとの 5〜9 秒の `console` の `warning`。

| 条件 | 回数 | 警告 |
|---|---|---|
| 同梱の Chromium、画素比 1、幅 1280 のまま | 3 | 0 |
| 同上、`/` を開いて 1280→768→375→1280 と切り替えてから | 3 | 0 |
| 幅 1280/375/768 で開いてから 1280/375 に切り替え、画素比 1 と 2 | 8 | 0 |
| 画素比 2 で、`/` のあと 768→375→1280 と切り替えてから開く | 4 | 0 |
| 画素比 1、同じ手順 | 4 | 0 |
| 実 Google Chrome（`channel: 'chrome'`、画面あり、画面の画素比）、同じ手順 | 6 | 0 |
| 同上で、A の別コンテキストのウィンドウを前面（`bringToFront`）にして B を開く（B は背面） | 6 | 0 |
| 実 Chrome で、写真の応答を 4 秒 / 1.5 秒 / 8 秒遅らせる、CPU を 6 倍 / 20 倍遅くする、4 秒遅延 + 6 倍 | 6 | 0 |
| 最終の spec（同梱 Chromium、画素比 2、切り替えあり）を `--repeat-each=3` | 3 | 0（下の「確認」） |

画素比 2 では `<img>` は `w640`、画素比 1 では `w320` を選び、どちらも同じ画面のリンクの `imagesrcset` に両方の候補があるので、リンクと `<img>` の選択は食い違わなかった。

## 分かったことと、分かっていないこと

- 分かった: ヘッドレス・実 Chrome・幅の切り替え・画素比・別のウィンドウが前面・遅延・低速な CPU のどれでも、`/explore` 単独の読み込みでは出ない。**issue の仮説（幅の切り替えのあとで先読みの候補と選ばれた候補が食い違う）は、少なくともこの手順では成り立たない**: 切り替えは `<link>` を作る SSR より前なので、リンクも `<img>` もそのときの幅で選ぶ。
- 分かっていない: 総合試験の 2 回で出た原因。総合試験は 6 つのコンテキスト・ブロックと解除・実ファイルを使った UI の投稿・数百回の遷移のあとの状態で、ここの手順はそこまで再現していない。未確認の候補（確かめていない仮説）: (1) 総合試験の B の `/explore` の先頭 6 枚に、ファイルが無い（404）か、すでにメモリキャッシュにある画像が混じっていた、(2) 同じ Chrome のプロセスで多数のタブ・コンテキストが動いて、load のあとに画像の要求が数秒遅れた。
- 製品のコードが原因だと示せる根拠は得られなかったので、`MediaImage.tsx` も `PostTileGrid.tsx` も変えていない。

## 確認

- 最終の spec の実行: `PORT=3104 node scripts/heavy.mjs pnpm exec playwright test e2e/explore-preload.spec.ts --project=chromium --retries=0 --repeat-each=3`（`--workers` は指定せず並列）は `rc=0`、`3 passed (13.7s)`。この前に、著者名を `Date.now().toString(36)` だけで作っていた版が同じ命令で `2 failed, 1 passed`（並列の 2 本が同じ `e2e_pmxdtkr97` を seedUser して 500。警告ではなくハーネスの失敗）だったので、乱数の接尾辞を足した。
- `e2e/explore-preload.spec.ts` › `発見の画像の先読みが使われずに警告が出る条件`: 上の画素比 2・切り替えありの手順で、(1) `<link rel=preload as=image>` の候補に、グリッドの `<img>` が選ばなかったものが無いこと、(2) 5 秒の観測（待ちの時間は、Chrome が数秒あとに出す警告を集めるための枠で、アプリの状態を待つものではない）で preload の警告が 0 件、を確かめる。再現しなかったので、これは赤から始めた spec ではなく、r3 で警告が出たときの手がかりを残す番犬として置く。

## 次にやること（提案。この PBI の範囲外）

総合試験 r3 の B のブラウザで、警告が出た時点で `link[rel=preload][as=image]` と `[data-testid=post-grid] img` の `currentSrc` / `complete`、404 の要求の有無を記録する。出なければ、AC-5 の判定は Director が決める。
