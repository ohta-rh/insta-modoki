// PreToolUse hook (ADR-0096): stop a command or a file write that would open a browser
// window on the user's screen. Exit 2 blocks the tool call; exit 0 lets it through,
// including when the input cannot be read (this hook must not stop other tools).
import { readFileSync } from 'node:fs';

const PATTERNS = [
  /headless\s*:\s*false/,
  /--headed\b/,
  /\bplaywright\b[^\n]*\s--ui\b/,
  /\bPWDEBUG=/,
  /open\s+-a\s+("Google Chrome"|Google\\ Chrome)/,
];

const MESSAGE =
  "no-visible-browser: 利用者の画面に窓を出すブラウザは使えません（ADR-0096）。chromium.launch({ channel: 'chrome', headless: true }) を使ってください";

let text = '';
try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const ti = input?.tool_input ?? {};
  text = [ti.command, ti.content, ti.new_string].filter((v) => typeof v === 'string').join('\n');
} catch {
  process.exit(0);
}

if (PATTERNS.some((re) => re.test(text))) {
  process.stderr.write(`${MESSAGE}\n`);
  process.exit(2);
}
process.exit(0);
