import { describe, expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HEAVY = join(import.meta.dirname, 'heavy.mjs');

type Run = { out: () => string; exited: Promise<number | null> };

/** Runs heavy.mjs against a private lock file (never the machine's real one) with a fast poll. */
function runHeavy(lockPath: string, args: string[]): Run {
  const child = spawn(process.execPath, [HEAVY, ...args], {
    env: { ...process.env, HEAVY_LOCK_PATH: lockPath, HEAVY_LOCK_POLL_MS: '50' },
  });
  let out = '';
  child.stdout.on('data', (chunk) => (out += chunk));
  child.stderr.on('data', (chunk) => (out += chunk));
  const exited = new Promise<number | null>((resolve) => child.on('close', resolve));
  return { out: () => out, exited };
}

async function until(check: () => boolean, what: string) {
  const end = Date.now() + 4000;
  while (!check()) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

function tempLock() {
  const dir = mkdtempSync(join(tmpdir(), 'heavy-'));
  return { dir, lock: join(dir, 'insta-verify.lock') };
}

const holder = (pid: number) =>
  `${JSON.stringify({ pid, head: 'abc1234', worktree: '/w/other', startedAt: '2026-12-03T00:00:00Z' })}\n`;

describe('heavy.mjs', () => {
  it('鍵を持つ相手が居る間は待ち、終わってから実行する', async () => {
    const { dir, lock } = tempLock();
    try {
      writeFileSync(lock, holder(process.pid));
      const run = runHeavy(lock, ['echo', 'ok']);
      await until(
        () =>
          run
            .out()
            .includes(
              'heavy: 別の verify（pid ' + process.pid + '、/w/other）が終わるまで待ちます',
            ),
        'the waiting notice',
      );
      await new Promise((r) => setTimeout(r, 300));
      expect(run.out()).not.toMatch(/^ok$/m);
      unlinkSync(lock);
      expect(await run.exited).toBe(0);
      expect(run.out()).toMatch(/^ok$/m);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('子の終了コードで終わり、鍵を放す', async () => {
    const { dir, lock } = tempLock();
    try {
      const run = runHeavy(lock, [process.execPath, '-e', 'process.exit(3)']);
      expect(await run.exited).toBe(3);
      expect(existsSync(lock)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('死んだ pid の鍵は引き継ぐ', async () => {
    const { dir, lock } = tempLock();
    try {
      // A pid that has just exited is dead.
      const dead = spawn(process.execPath, ['-e', '']);
      const deadPid = dead.pid as number;
      await new Promise((r) => dead.on('close', r));
      writeFileSync(lock, holder(deadPid));
      const run = runHeavy(lock, ['echo', 'taken']);
      expect(await run.exited).toBe(0);
      expect(run.out()).toContain('引き継ぎます');
      expect(run.out()).toMatch(/^taken$/m);
      expect(existsSync(lock)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('引数が無いとき使い方を出して 2 で終わる', async () => {
    const { dir, lock } = tempLock();
    try {
      const run = runHeavy(lock, []);
      expect(await run.exited).toBe(2);
      expect(run.out()).toContain('使い方: node scripts/heavy.mjs <command> [args...]');
      expect(existsSync(lock)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('the lock is shared (AC-5)', () => {
  it('verify.mjs and heavy.mjs import createFileLock and do not define it', () => {
    for (const file of ['verify.mjs', 'heavy.mjs']) {
      const text = readFileSync(join(import.meta.dirname, file), 'utf8');
      const uses = text.split('\n').filter((l) => l.includes('createFileLock'));
      expect(
        uses.every((l) => !/function createFileLock/.test(l)),
        file,
      ).toBe(true);
      expect(text, file).toMatch(/from '\.\/lib\/verify-lock\.mjs'/);
    }
  });
});
