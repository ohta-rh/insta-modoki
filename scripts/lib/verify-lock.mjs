// The machine-wide lock shared by verify and heavy.mjs (ADR-0062, ADR-0085).
import { execFileSync } from 'node:child_process';
import { linkSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** How long a holder waits for the lock, and how often it looks again (ADR-0062). */
export const LOCK_WAIT_LIMIT_MS = 60 * 60_000;
export const LOCK_POLL_MS = 10_000;
const LOCK_NOTICE_MS = 60_000;

/** The lock file of this machine: the same one for every worktree. */
export const lockPathFor = (root) =>
  resolve(
    root,
    execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim(),
    'insta-verify.lock',
  );

/** `kill(pid, 0)`: ESRCH = gone; EPERM = alive but not ours. */
export const isAlive = (pid) => {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

/** An unparsable lock younger than this is a lock being written elsewhere, so it counts as live. */
export const LOCK_YOUNG_MS = 5_000;

const realFs = { writeFileSync, linkSync, unlinkSync, readFileSync, statSync };

/**
 * The lock file. `path` is a string or a function returning one; `fsOps` and `now` are injectable.
 * `create` writes the full JSON to `<lock>.<pid>.tmp` and hard-links it to the lock (EEXIST when held),
 * so the lock never exists empty.
 * @param {string | (() => string)} path
 * @param {{ writeFileSync: Function, linkSync: Function, unlinkSync: Function, readFileSync: Function, statSync: Function }} [fsOps]
 * @param {() => number} [now]
 */
export function createFileLock(path, fsOps = realFs, now = () => Date.now()) {
  const at = () => (typeof path === 'function' ? path() : path);
  return {
    create: (info) => {
      const tmp = `${at()}.${info.pid}.tmp`;
      fsOps.writeFileSync(tmp, `${JSON.stringify(info)}\n`);
      try {
        fsOps.linkSync(tmp, at());
        return true;
      } catch (error) {
        if (error.code === 'EEXIST') return false;
        throw error;
      } finally {
        try {
          fsOps.unlinkSync(tmp);
        } catch {
          // already gone
        }
      }
    },
    /** null: no lock. An unparsable file reads as `{ pid: NaN }`, plus `young: true` under 5 s old. */
    read: () => {
      let text;
      try {
        text = fsOps.readFileSync(at(), 'utf8');
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
      try {
        const info = JSON.parse(text);
        if (typeof info === 'object' && info !== null) return info;
      } catch {
        // fall through: unparsable
      }
      try {
        const young = now() - fsOps.statSync(at()).mtimeMs < LOCK_YOUNG_MS;
        return young ? { pid: Number.NaN, young: true } : { pid: Number.NaN };
      } catch {
        return null; // vanished meanwhile
      }
    },
    remove: () => {
      try {
        fsOps.unlinkSync(at());
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    },
  };
}

/**
 * Takes the lock. `d` supplies `lock`, `makeInfo()` (read at every attempt, so the recorded info is the
 * one read when the lock is won), `isAlive`, `now`, `sleep`, `log`. `label` prefixes every line;
 * `timeoutMessage` is printed after 60 minutes. Returns the info that was written, or null after the limit.
 */
export async function acquireLock(d, label, timeoutMessage) {
  const startedWaiting = d.now();
  let waitingNoticed = false;
  let nextNoticeAt = LOCK_NOTICE_MS;
  for (;;) {
    const info = d.makeInfo();
    if (d.lock.create(info)) return info;
    const holder = d.lock.read();
    if (holder === null) continue; // released between create and read: try again
    if (!holder.young && !d.isAlive(holder.pid)) {
      d.log(`${label}: 終わっていない verify（pid ${holder.pid}）のロックを引き継ぎます`);
      d.lock.remove();
      continue;
    }
    const waited = d.now() - startedWaiting;
    if (waited > LOCK_WAIT_LIMIT_MS) {
      d.log(`${label}: ${timeoutMessage}`);
      return null;
    }
    const who = Number.isNaN(holder.pid) ? '不明' : holder.pid;
    if (!waitingNoticed) {
      d.log(
        `${label}: 別の verify（pid ${who}、${holder.worktree ?? '不明'}）が終わるまで待ちます`,
      );
      waitingNoticed = true;
    } else if (waited >= nextNoticeAt) {
      d.log(
        `${label}: 別の verify（pid ${who}、${holder.worktree ?? '不明'}）を ${Math.floor(waited / 60_000)} 分待っています`,
      );
    }
    while (waited >= nextNoticeAt) nextNoticeAt += LOCK_NOTICE_MS;
    await d.sleep(d.pollMs ?? LOCK_POLL_MS);
  }
}
