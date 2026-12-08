import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const agent = readFileSync(join(ROOT, '.claude/agents/epic-tester.md'), 'utf8');
const delivery = readFileSync(join(ROOT, '.claude/rules/delivery.md'), 'utf8');

describe('epic-tester.md の重い手順（ADR-0062 / ADR-0085 / ADR-0094）', () => {
  it('総合試験の重い手順は全部 heavy.mjs を通す', () => {
    expect(agent).toContain('node scripts/heavy.mjs pnpm build');
    expect(agent).toMatch(/node scripts\/heavy\.mjs node \S*\.mjs/);
    expect(agent).toMatch(/node scripts\/heavy\.mjs (pnpm exec )?playwright test/);
  });

  it('ブラウザの操作の手順書はアプリの起動と止めることも 1 つのコマンドで流す', () => {
    expect(agent).toMatch(/starts and stops the app itself/);
  });

  it('総合試験の操作は 60 分より短く分ける', () => {
    expect(agent).toMatch(/under 60 minutes/);
    expect(agent).toMatch(/split/i);
  });

  it('CDP の手順書を heavy.mjs の下で流す（ADR-0094）', () => {
    expect(agent).toMatch(/CDP driver script[^]*heavy\.mjs/i);
    expect(delivery).toMatch(/CDP[^]*heavy\.mjs/i);
  });

  it('ブラウザの健全性は、手順書の計数から取る', () => {
    expect(agent).toMatch(/pageerror[^]*counters/);
  });
});

describe('総合試験は利用者の画面に出ない（ADR-0096）', () => {
  it('総合試験はインストール済みの Google Chrome をヘッドレスで動かし、利用者の画面に窓を出さない（ADR-0096）', () => {
    for (const text of [agent, delivery]) {
      expect(text).toContain("chromium.launch({ channel: 'chrome', headless: true })");
      expect(text).not.toContain('headless: false');
    }
    expect(agent).toMatch(/bundled Chromium[^]*(never|not)/i);
  });

  it('画面に窓を出す代わりの手段を持たない（ADR-0096）', () => {
    const tools = /^tools:.*$/m.exec(agent)?.[0] ?? '';
    expect(tools).not.toContain('mcp__chrome-devtools__');
    for (const text of [agent, delivery]) {
      expect(text).not.toMatch(/claude-in-chrome/);
      expect(text).not.toMatch(/chrome-devtools MCP/);
    }
    expect(agent).toContain('headless Google Chrome unavailable');
    expect(agent).toContain('BLOCKED');
  });

  it('レポートに手前のアプリの前後を書く', () => {
    expect(agent).toContain(
      'osascript -e \'tell application "System Events" to get name of first process whose frontmost is true\'',
    );
    expect(agent).toContain('browser.version()');
    expect(agent).toMatch(/## 対象[^]*(frontmost|手前のアプリ)/);
  });
});
