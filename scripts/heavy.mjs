// heavy: runs a heavy command (a wide `vitest run`, `playwright test`) under the same machine-wide
// lock as verify, so it never overlaps one (ADR-0085, ADR-0062).
//   node scripts/heavy.mjs <command> [args...]
// Exit code: the child's (1 when it died by a signal or did not start), 2 for no arguments,
// 1 when the lock stays taken for 60 minutes.
import { spawn } from 'node:child_process';
import { availableParallelism, loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';
import {
  acquireLock,
  createFileLock,
  isAlive,
  LOCK_POLL_MS,
  lockPathFor,
} from './lib/verify-lock.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

/** Returns the process exit code. */
export async function main(argv) {
  if (argv.length === 0) {
    console.log('使い方: node scripts/heavy.mjs <command> [args...]');
    return 2;
  }
  const lock = createFileLock(process.env.HEAVY_LOCK_PATH ?? (() => lockPathFor(root)));
  const info = await acquireLock(
    {
      lock,
      isAlive,
      pollMs: Number(process.env.HEAVY_LOCK_POLL_MS) || LOCK_POLL_MS,
      now: () => Date.now(),
      sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
      log: (line) => console.log(line),
      makeInfo: () => ({
        pid: process.pid,
        command: argv.join(' '),
        worktree: root,
        startedAt: new Date().toISOString(),
      }),
    },
    'heavy',
    '60 分待っても鍵が空きません',
  );
  if (info === null) return 1;

  // Only our own lock is ever removed.
  const release = () => {
    if (lock.read()?.pid === process.pid) lock.remove();
  };
  let child = null;
  const onSignal = (signal, code) => () => {
    child?.kill(signal);
    release();
    process.exit(code);
  };
  const onInt = onSignal('SIGINT', 130);
  const onTerm = onSignal('SIGTERM', 143);
  process.on('SIGINT', onInt);
  process.on('SIGTERM', onTerm);
  try {
    console.log(`heavy: load average ${loadavg()[0]} / CPU ${availableParallelism()}`);
    const status = await new Promise((done) => {
      child = spawn(argv[0], argv.slice(1), { stdio: 'inherit' });
      child.on('error', () => done(1));
      child.on('close', (code) => done(code));
    });
    return typeof status === 'number' ? status : 1;
  } finally {
    release();
    process.off('SIGINT', onInt);
    process.off('SIGTERM', onTerm);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
