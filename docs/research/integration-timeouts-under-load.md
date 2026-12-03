---
type: Research
title: 負荷のあるマシンで結合テストが 5 秒の時間切れで落ちる原因の調査
description: verify の結合の段と同じコマンドを、何も流さない・別の vitest を同時に流す・Playwright を同時に流す、の 3 状態で測った記録。同時に重い実行を流すと 1 本あたりの時間は中央値で 1.3〜2.0 倍、最大 7.1 倍になり、鍵の外の重い実行が主な原因。5000ms の時間切れそのものは再現しておらず、原因は遅れの数字からの推論。2026-12-03 時点（#138）。
tags: [research, integration-test, timeout, verify, load]
status: stable
---

# 負荷のあるマシンで結合テストが 5 秒の時間切れで落ちる原因の調査

2026-12-03 の調査（#138）。対象は、PBI と関係ない結合テストが `Test timed out in 5000ms` で落ち、流し直すと通ることが繰り返し起きたこと（`visibility-m1.int.test.ts`、`request-upload-urls.int.test.ts`、`notification-cleanup.int.test.ts`、`block-user.int.test.ts` の 61 回目）。製品のコードも設定も変えていない。

# 結論

原因（一文）: 主な原因は仮説 2 で、verify の鍵の外で広い `vitest run src` や Playwright を同時に流すと、結合テスト 1 本あたりの時間が中央値で 1.3〜2.0 倍、最大で 7.1 倍に伸び（何も流さない状態の 1.0 倍に対して。下の表）、何も流さなくても 1.4〜1.8 秒かかる既定 5 秒のテストが 2.8〜3.5 倍の遅れで 5 秒を超えるため、仮説 1（ADR-0059 の見込みは 4 倍）の余裕が実際は 2.8〜3.5 倍しかない形で破れる。仮説 1 は従たる原因で、`int-budget` は変えた結合テストの 1 本だけを測る（`scripts/int-budget.mjs`）ので、既定 5 秒のままの `visibility-m1`（何も流さない状態で 1434ms）と `request-upload-urls`（同 1793ms）は 1250ms（`BUDGET_RATIO` 0.25 × 5000）を超えているのに検査に引っかからない。

確かめ切れていないこと: 今回の 4 回の計測で `Test timed out in 5000ms` の文面は 1 度も再現しなかった（既定 5 秒のテストの最長は 3460ms）。落ちる条件は、この 3 状態の伸び方の外（同時に流すものがもっと多い、など）にある。(b) の計測では別の落ち方（`ECONNRESET`）が 1 件出た。つまり「負荷が時間切れの原因」は、遅れの数字からの推論であって、時間切れそのものの再現ではない。

次の直し方（1 つ）: verify の鍵（ADR-0062）を、広い vitest と Playwright にも使う。下の「直しの PBI の本文の案」に書く。

# 計測

## 手順

- 場所: worktree `.worktrees/pbi-138`（slot 3、port 3103）。16 コアのホスト。計測の間、foreign（ほかの worktree の）`scripts/verify.mjs` は 1 度も動いていなかった（各計測の前後に `ps -eo pid,command | grep scripts/verify.mjs` で確認）。ただし、ほかのプロジェクトの `next dev` と、メインの checkout の `opennextjs-cloudflare preview --port 3100` は計測の間ずっと動いていた（負荷の下地）。
- 測る対象（verify の結合の段と同じコマンド。`scripts/verify.mjs` の `STEPS` の `integration`）に、テストごとの時間を取るための JSON 出力だけを足した。

```
pnpm exec vitest run --passWithNoTests .int.test.ts --exclude src/shared/db/seed/seed.int.test.ts --reporter=default --reporter=json --outputFile.json=.tmp_v/<状態>.json
```

- 負荷（同じ worktree の別のプロセス）:
  - (b): `pnpm exec vitest run src`（215 ファイル、結合テストを含む。単独で 203.5 秒）
  - (c): `PORT=3103 pnpm exec playwright test --workers=6 --project=chromium`（`pnpm build` 済み。436 件、2.2 分）。アプリが応答してから 15 秒待って測り始めた。
- 「5 分の負荷の平均」は `sysctl -n vm.loadavg` の 2 つ目の値。

## 結果

| 状態 | 時刻（2026-12-03） | 結合の所要 | 負荷の平均（1・5・15 分）前 → 後 | 件数 | テスト 1 本の最大 | 5000ms を超えた件数 | 1250ms を超えた件数 | 全テストの時間の合計 | 結果 |
|---|---|---|---|---|---|---|---|---|---|
| (a) 何も流さない（ほかのプロジェクトの next dev とメインの preview は動いていた） | 22:42:16〜22:42:43 | 25.3 秒 | 3.98・7.63・10.15 → 8.84・8.46・10.36 | 536 | 18,936ms | 2 | 16 | 166.5 秒 | 536 通った（rc=0） |
| (b) `vitest run src` を同時に | 22:42:51〜22:43:52 | 60.4 秒 | 8.21・8.34・10.31 → 37.17・16.31・13.13 | 536 | 35,397ms | 6 | 37 | 336.1 秒 | 1 件落ちた（rc=1、下記） |
| (c) Playwright を同時に（1 回目） | 22:46:57〜22:47:34 | 36.8 秒 | 8.12・11.53・11.70 → 18.74・13.81・12.52 | 536 | 30,368ms | 3 | 22 | 233.3 秒 | 536 通った（rc=0） |
| (c) 同（2 回目） | 22:47:38〜22:48:17 | 38.7 秒 | 18.60・13.86・12.55 → 24.01・15.84・13.33 | 536 | 32,210ms | 3 | 22 | 229.4 秒 | 536 通った（rc=0） |

- 最大・5000ms 超は、どの状態でも `notification-cleanup`（1,200 件、自前の上限 60 秒）と `get-feed.perf`（自前の上限 120 秒）、`block-user` の 61 回目（30 秒）・`list-story-tray`・`search-users`（60 秒）が占める。**自前の上限を持たない（既定 5000ms の）テストで 5000ms を超えたものは、どの状態にも無かった。**
- (a) に対する 1 本ごとの時間の比（(a) で 300ms を超える 132 本）: (b) 中央値 1.98・最大 7.14（`get-feed.perf` の「12 件のページと 1 件のページで問い合わせの回数が同じ」1351 → 9643ms）、(c) 1 回目 中央値 1.32・最大 4.37、(c) 2 回目 中央値 1.29・最大 4.86。
- 落ちた 1 件（(b)）: `notification-cleanup.int.test.ts` の 1,200 件のテストが、`createUser` の `insert` で `TypeError: fetch failed` ← `Error: read ECONNRESET`（miniflare への接続が切れた）で落ちた。時間切れではない。同じ worktree で結合テストが二重に動いて（計測する側と、負荷の `vitest run src` の中）workerd が重くなったときの別の落ち方で、再現するかは未確認。
- 同じ負荷の `vitest run src` は、seed の結合テスト（verify の結合の段からは外してある）が 80 秒で落ちて rc=1 だった（`seed.int.test.ts`、上限は自前）。計測の対象ではない。
- 今回の issue が挙げた、既定 5000ms のテストの実際の時間（ms。(a) / (b) / (c) 1 回目 / (c) 2 回目）:

| テスト | (a) | (b) | (c)1 | (c)2 |
|---|---|---|---|---|
| `visibility-m1`「ブロックした相手の行が…」 | 1434 | 2996 | 2257 | 2214 |
| `request-upload-urls`「1 時間に 300 枚を超える…」 | 1793 | 3460 | 2018 | 2244 |

  最も遅くなった (b) でも 60〜69% で、5000ms に届くには (a) の 2.8 倍（`request-upload-urls`）〜3.5 倍（`visibility-m1`）が要る。

## 計測の限界

- 各状態 1 回（(c) だけ 2 回）。ほかの負荷（ほかのプロジェクト、Spotlight など）が入るため、数字は幅を持つ。
- (b) では、負荷の側にも結合テストが入っている（同じ worktree で結合が 2 つ動く）。実際の事故（別の PBI の広い vitest と verify）に近いが、`vitest run src` だけの負荷とは言えない。
- 負荷の平均は 16 コアに対して (b) の終わりで 37、(c) で 19〜24。2026-12-03 の落ちた回の負荷は記録が無い。

# 直しの PBI の本文の案

この案は #139 として起票した。

**タイトル**: `verify の鍵を広い vitest と Playwright にも使い、鍵の外の重い実行で結合テストが遅れないようにする`

- ユーザーストーリー: Director として、verify が実装役・レビュアーの重い実行に遅らされないようにしたい。なぜなら、PBI と関係ない時間切れで verify を何度も流し直して統合が遅れているから。
- 根本原因: `scripts/verify.mjs` の鍵（ADR-0062）は verify 同士だけを順に並べ、`pnpm exec vitest run src` や `pnpm exec playwright test` は鍵の外で同時に動き、その間の結合テストが中央値で最大 2.0 倍、最大 7.1 倍に遅れる（`docs/research/integration-timeouts-under-load.md` の表）。
- 方針（決定）: `scripts/heavy.mjs <command...>` を足す。verify と同じ鍵（`$(git rev-parse --git-common-dir)/insta-verify.lock`、同じ待ち方・同じ 60 分の上限・死んだ pid の引き継ぎ）を取ってから `<command>` を実行し、その終了コードで終わる。鍵の取り方は `scripts/verify.mjs` の `createFileLock` を共有の module に出して使う。`pbi-implementer`・`code-reviewer`・`security-reviewer` の指示（`.claude/agents/`）と `.claude/rules/tdd.md` に、広い（ファイルを 2 つ以上、または `src` 全体の）`vitest run` と `playwright test` は `node scripts/heavy.mjs` 越しに流す、と書く。1 ファイルだけの vitest は鍵の外でよい。
- 触るファイル: `scripts/heavy.mjs`（新規）、`scripts/heavy.test.ts`（新規）、`scripts/verify.mjs`（鍵の部分の切り出し）、`.claude/agents/pbi-implementer.md`、`.claude/agents/code-reviewer.md`、`.claude/agents/security-reviewer.md`、`.claude/rules/tdd.md`、`docs/adr/`（ADR 1 本）。
- AC の案: (1) Given verify が鍵を持っている / When `node scripts/heavy.mjs echo ok` を流す / Then 待ち中の表示を出し、verify が終わってから `ok` を出す。(2) Given 鍵が空 / When `heavy.mjs` が子の終了コード 3 を返すコマンドを流す / Then 終了コードが 3 で、鍵が消えている。(3) Given 持ち主の pid が死んだ鍵 / When `heavy.mjs` を流す / Then 引き継いで実行する。(4) 仕上げの確認: 同じ計測（この文書の (b)）を、`heavy.mjs` 越しに `vitest run src` を流して 1 回行い、結合の段の所要と最大の時間が (a) に近い（中央値の比が 1.2 以下）ことを文書に追記する。
- 最初に落とすテスト: `scripts/heavy.test.ts` の「鍵を持つ相手が居る間は待ち、終わってから実行する」。
- 別に検討（この PBI に含めない）: `int-budget` を変更したファイルだけでなく `--all` でも定期に流し、`visibility-m1`（1434ms）と `request-upload-urls`（1793ms）のような、1250ms を超える既定 5000ms のテストに自前の上限を付ける。

# 追記: `heavy.mjs` 越しの再計測（#139）

2026-12-03 23:13〜23:18。状態 (b) の負荷（`pnpm exec vitest run src`）を `node scripts/heavy.mjs` 越しに流し、計測する側の結合の段（上の「手順」と同じコマンド）も `heavy.mjs` 越しに流した。verify の鍵（`insta-verify.lock`）を取り合うので、計測は負荷が終わるまで待ち（`heavy: 別の verify（… ）を 2 分待っています` まで出た）、負荷が終わってから単独で走った。同じ worktree、同じホスト（`foreign` の verify は動いていない）。

| 状態 | 結合の所要 | 件数 | テスト 1 本の最大 | (a) に対する 1 本ごとの時間の比（(a) で 300ms を超える 157 本） |
|---|---|---|---|---|
| (a') 何も流さない（再計測） | 29.1 秒 | 536 通った | 22,002ms | 1.0 |
| (b') 負荷を `heavy.mjs` 越しに流し、計測も `heavy.mjs` 越し | 26.3 秒 | 536 通った | 23,305ms | 中央値 0.82・最大 2.73 |

- 中央値の比は 0.82 で、基準の 1.2 以下。同じ負荷を鍵の外で流した (b)（中央値 1.98・最大 7.14）に対して、同時実行が無くなった分だけ遅れが消えた。最大 2.73 は `notification-cleanup` などの自前の上限を持つ重いテストのばらつき（ほかのプロジェクトの `next dev` などが動いていた分）。
- 負荷の側は、上と同じく seed の結合テスト 1 件で落ちた（`vitest run src` は rc=1、214 ファイル通過）。計測の対象ではない。
- 限界: 各 1 回。計測の側が鍵を待つので、これは「同時に動かない」ことの確認であり、verify の中で動く結合テストと重い実行が同時に動いたときの時間そのものではない。
