---
type: ADR
title: "ADR-0092: 一覧のグリッドの画像は <picture> で包み、React の自動の先読みを出さない"
description: "PostTileGrid の <img> を <source> のない <picture className=\"contents\"> で包み、React が最初の 6 枚から作る link rel=preload を出さない。先読みは投稿の画面の主な写真だけにする。"
tags: [performance, images, react]
status: stable
---

# ADR-0092: 一覧のグリッドの画像は <picture> で包み、React の自動の先読みを出さない

- ステータス: 採用
- 日付: 2026-12-08
- 決定者: エージェント（委任された判断。#156 に書かれた決定を記録する）
- 関連: #156 / #155 / EPIC #14 の総合試験 r1〜r3 / `src/features/post/ui/PostTileGrid.tsx` / [ADR-0074](0074-inline-blur-placeholder-only-for-the-priority-photo.md)

## 背景

- React 19 はサーバーで描くとき、`loading="lazy"`・`fetchPriority="low"` でなく、`<picture>` と `<noscript>` の中でもない `<img>` から `<link rel=preload as=image imagesrcset imagesizes>` を作る（`node_modules/.pnpm/react-dom@19.3.1_react@19.3.1/node_modules/react-dom/cjs/react-dom-server.edge.production.js:2227-2236`、`tagScope & 3` の判定）。グリッドの最初の 6 枚がこれに当たる。
- 投稿の画面（`/p/<id>`）を開いた利用者が `/explore` に戻ると、ブラウザはキャッシュにある `w640` を `<img>` の候補に選び、先読みの `w320` は使われずに残って警告が出た（r3 の記録）。HTML の仕様は srcset の候補の選び方をブラウザに任せている: https://html.spec.whatwg.org/multipage/images.html#selecting-an-image-source
- 新しい利用者が単独で開くと食い違いは約 50 回起きなかった（`docs/research/explore-preload-warning.md`）。

## 決定

- `PostTileItem` の `<img>` を、`<source>` を持たない `<picture className="contents">` で包む。`<img>` の属性（`loading`、`srcSet`、`sizes`）は変えない。
- 一覧のグリッドの画像には自動の先読みを出さない。先読みは投稿の画面の主な写真（`MediaImage` の `priority`）だけにする。

## 検討した選択肢

| 選択肢 | 長所 | 短所 |
|---|---|---|
| `<picture>` で包む（採用） | 先読みだけが消える。`loading` は今のまま。`display: contents` で並びは同じ | 意味のない包みが 1 つ増える |
| 6 枚全部に `loading="lazy"` | 先読みが出ない | 最初の画面の画像が遅れる |
| `fetchPriority="low"` | 先読みが出ない | 優先度が下がる |
| srcset を 1 候補にする | 食い違いが起きない | 高解像度の画面で画質が落ちる。範囲外 |

## 結果

- 先読みの警告の原因（先読みの候補と選ばれた画像の食い違い）が起きなくなる。最初の 6 枚はそのまま早く読み込まれる。
- 受け入れる費用: 最初の 6 枚の取得の開始が、HTML の解析で `<img>` に着く時点になり、`<head>` の先読みより少し遅れる。
- 守ること: グリッドに画像を足すときも `<picture>` で包む。`e2e/explore-preload.spec.ts` が、グリッドの `link[rel=preload][as=image]` が 0 本であることを見る。
