import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const HOOK = join(import.meta.dirname, 'no-visible-browser.mjs');

function run(input: string) {
  const r = spawnSync('node', [HOOK], { input, encoding: 'utf8' });
  return { code: r.status, stderr: r.stderr };
}

function bash(command: string) {
  return JSON.stringify({ tool_name: 'Bash', tool_input: { command } });
}

// Built at runtime so this file itself is not stopped by the hook.
const windowed = ['headless', 'false'].join(': ');
const windowedTight = ['headless', 'false'].join(':');
const headed = ['--', 'headed'].join('');
const ui = ['--', 'ui'].join('');
const pwdebug = ['PWDEBUG', '1'].join('=');

describe('no-visible-browser フック（ADR-0096）', () => {
  it('窓を出すブラウザの起動を止める', () => {
    const cases = [
      bash(`node -e "chromium.launch({ channel: 'chrome', ${windowed} })"`),
      bash(`node -e "chromium.launch({ ${windowedTight} })"`),
      bash(`pnpm exec playwright test ${headed}`),
      bash(`pnpm exec playwright test ${ui}`),
      bash(`${pwdebug} pnpm exec playwright test`),
      bash('open -a "Google Chrome"'),
      bash('open -a Google\\ Chrome'),
      bash(`node -e "launch(${JSON.stringify({ ['headless']: false })})"`),
      bash(`node x.mjs ${['--headless', 'false'].join('=')}`),
      bash(['open', '-na', '"Google Chrome"'].join(' ')),
      bash(['pnpm exec playwright test', '--debug'].join(' ')),
      bash(['pnpm exec playwright', 'codegen', 'http://localhost:3101'].join(' ')),
      bash(['open', '"/Applications/Google Chrome.app"'].join(' ')),
      bash(['open', '-b', 'com.google.Chrome'].join(' ')),
      bash('"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" http://localhost'),
      bash(['open', '-a', '"google  chrome"'].join(' ')),
      bash(['pnpm exec playwright', 'test ' + ui].join('\n')),
      JSON.stringify({
        tool_name: 'MultiEdit',
        tool_input: { edits: [{ new_string: 'ok' }, { new_string: `launch({ ${windowed} })` }] },
      }),
      JSON.stringify({
        tool_name: 'NotebookEdit',
        tool_input: { new_source: `launch({ ${windowed} })` },
      }),
      JSON.stringify({ tool_name: 'Write', tool_input: { content: `launch({ ${windowed} })` } }),
      JSON.stringify({ tool_name: 'Edit', tool_input: { new_string: `launch({ ${windowed} })` } }),
    ];
    for (const input of cases) {
      const r = run(input);
      expect(r.code, input).toBe(2);
      expect(r.stderr).toContain('ADR-0096');
      expect(r.stderr).toContain("chromium.launch({ channel: 'chrome', headless: true })");
    }
  }, 30_000);

  it('窓を出さない入力は通す', () => {
    const cases = [
      bash('node -e "chromium.launch({ channel: \'chrome\', headless: true })"'),
      bash('pnpm exec playwright test'),
      bash('echo ok'),
      '',
      '{}',
      '{ not json',
    ];
    for (const input of cases) {
      expect(run(input).code, input).toBe(0);
    }
  }, 30_000);

  it('サブディレクトリから流しても止める（相対パスに頼らない）', () => {
    const r = spawnSync('node', [HOOK], {
      input: bash(['open', '-a', '"Google Chrome"'].join(' ')),
      encoding: 'utf8',
      cwd: join(import.meta.dirname),
    });
    expect(r.status).toBe(2);
  });
});
