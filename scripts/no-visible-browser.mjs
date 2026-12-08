// PreToolUse hook (ADR-0096): stop a command or a file write that would open a browser
// window on the user's screen. Exit 2 blocks the tool call; exit 0 lets it through,
// including when the input cannot be read (this hook must not stop other tools).
import { readFileSync } from 'node:fs';

const PATTERNS = [
  /headless["']?\s*[:=]\s*(false|!1|0)\b/i,
  /--headed\b/,
  /\bplaywright\b[^\n]*\s--ui\b/,
  /\bPWDEBUG=/,
  /\bopen\s+(-[A-Za-z]*\s+)*-[A-Za-z]*a[A-Za-z]*\s+("Google Chrome"|Google\\ Chrome|'Google Chrome')/,
];

const MESSAGE =
  "no-visible-browser: 利用者の画面に窓を出すブラウザは使えません（ADR-0096）。chromium.launch({ channel: 'chrome', headless: true }) を使ってください";

let text = '';
try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const ti = input?.tool_input ?? {};
  const edits = Array.isArray(ti.edits) ? ti.edits.map((e) => e?.new_string) : [];
  text = [ti.command, ti.content, ti.new_string, ti.new_source, ...edits]
    .filter((v) => typeof v === 'string')
    .join('\n');
} catch {
  process.exit(0);
}

if (PATTERNS.some((re) => re.test(text))) {
  process.stderr.write(`${MESSAGE}\n`);
  process.exit(2);
}
process.exit(0);
