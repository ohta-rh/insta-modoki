// verify: runs every check in a fixed order and stops at the first failure (ADR-0024).
// Add a step by adding an entry to STEPS; docs/guides/verify.md must list the same steps.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { availableParallelism, loadavg } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acquireLock, createFileLock, isAlive, lockPathFor } from './lib/verify-lock.mjs';

/** Line coverage (%) required for src/**\/model/** and src/shared/config/**. */
export const COVERAGE_LINES = 80;

export const meetsCoverage = (linePercent) => linePercent >= COVERAGE_LINES;

export const STEPS = [
  // The same `git diff --check` the Director runs before a push, so a trailing space is stopped here (ADR-0088).
  { name: 'diff-check', command: 'node scripts/diff-check.mjs' },
  { name: 'typecheck', command: 'pnpm typecheck' },
  { name: 'lint', command: 'pnpm lint' },
  { name: 'format', command: 'pnpm format:check' },
  { name: 'docs', command: 'node scripts/check-docs.mjs docs' },
  {
    name: 'unit',
    command: 'pnpm exec vitest run --coverage --exclude "**/*.int.test.ts"',
  },
  {
    name: 'integration',
    // worker は 4 つまで: CPU の数だけ立てると外の負荷と重なって時間切れになる（ADR-0095）。
    command: 'pnpm exec vitest run --passWithNoTests .int.test.ts --maxWorkers=4',
    skipUnlessIntegrationTests: true,
  },
  // The bench seed floods the shared Garage, so it runs after, not beside, the other tests (ADR-0058).
  // vitest.config.ts leaves the file out unless SEED_INT=1, so only this step picks it up.
  {
    name: 'integration-seed',
    command: 'pnpm exec vitest run src/shared/db/seed/seed.int.test.ts',
    env: { SEED_INT: '1' },
    skipUnlessIntegrationTests: true,
  },
  // Each changed integration test, alone, stays within 25% of its timeout (ADR-0059).
  { name: 'int-budget', command: 'node scripts/int-budget.mjs' },
  { name: 'build', command: 'pnpm build' },
  { name: 'e2e', command: 'pnpm e2e' },
  // Fast (one page load): the initial JS stays within budget. Needs the build (ADR-0046).
  { name: 'perf-budget', command: 'node scripts/perf/bundle.mjs' },
];

/** Added only by `--with-perf` (slow: Lighthouse x 9, INP, 220 feed requests; needs `seed:bench`). */
export const PERF_STEP = { name: 'perf', command: 'node scripts/perf/run.mjs' };

const root = fileURLToPath(new URL('..', import.meta.url));

/** Directories searched for `*.int.test.ts` (scripts/ holds the slot script's integration test). */
export const INTEGRATION_DIRS = ['src', 'scripts', 'tests'];

export function findIntegrationTests(dir) {
  if (!existsSync(dir)) return false;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (findIntegrationTests(path)) return true;
    } else if (entry.name.endsWith('.int.test.ts')) {
      return true;
    }
  }
  return false;
}

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const lockPath = () => lockPathFor(root);

/** The running step, so a signal can stop it (exec is async so signals are handled while it runs). */
let child = null;

const defaultDeps = {
  /** @type {(command: string, env?: Record<string, string>) => number | null | Promise<number | null>} */
  exec: (command, env) =>
    new Promise((resolveExec) => {
      child = spawn(command, {
        shell: true,
        stdio: 'inherit',
        cwd: root,
        env: { ...process.env, ...env },
      });
      child.on('error', () => resolveExec(1));
      child.on('close', (code) => {
        child = null;
        resolveExec(code);
      });
    }),
  log: (line) => console.log(line),
  /** @type {Record<string, string | undefined>} */
  env: process.env,
  hasIntegrationTests: () => INTEGRATION_DIRS.some((d) => findIntegrationTests(join(root, d))),
  pid: process.pid,
  worktree: root,
  now: () => Date.now(),
  sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
  isAlive,
  lock: createFileLock(lockPath),
  git: () => ({
    head: git('rev-parse', 'HEAD'),
    branch: git('branch', '--show-current') || 'detached',
  }),
  load: () => ({ load1: loadavg()[0], cpus: availableParallelism() }),
  /** Calls `handler(signal?)` on exit, SIGINT and SIGTERM; returns the function that removes it. */
  onExit: (handler) => {
    const onExit = () => handler();
    const onInt = () => {
      child?.kill('SIGINT');
      handler('SIGINT');
      process.exit(130);
    };
    const onTerm = () => {
      child?.kill('SIGTERM');
      handler('SIGTERM');
      process.exit(143);
    };
    process.on('exit', onExit);
    process.on('SIGINT', onInt);
    process.on('SIGTERM', onTerm);
    return () => {
      process.off('exit', onExit);
      process.off('SIGINT', onInt);
      process.off('SIGTERM', onTerm);
    };
  },
};

const short = (sha) => sha.slice(0, 7);

/** Takes the machine-wide verify lock (ADR-0062). Returns `{ info, branch }` when held, null after waiting too long. */
async function takeLock(d) {
  let branch = 'detached';
  const info = await acquireLock(
    {
      ...d,
      makeInfo: () => {
        // HEAD is read at every attempt, so the one recorded is the one read when the lock is won.
        const state = d.git();
        branch = state.branch;
        return {
          pid: d.pid,
          head: short(state.head),
          worktree: d.worktree,
          startedAt: new Date(d.now()).toISOString(),
        };
      },
    },
    'verify',
    '60 分待っても別の verify が終わりません',
  );
  return info === null ? null : { info, branch };
}

/** Returns the process exit code: 0 ok, the failed command's code (or 1), 2 for bad arguments. */
export async function main(argv, deps = defaultDeps) {
  const d = { ...defaultDeps, ...deps };
  const { exec, log, hasIntegrationTests, env } = d;
  let only = null;
  const skip = [];
  let list = false;
  let withPerf = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--list') list = true;
    else if (argv[i] === '--with-perf') withPerf = true;
    else if (argv[i] === '--only' && argv[i + 1] !== undefined) only = argv[++i];
    else if (argv[i] === '--skip' && argv[i + 1] !== undefined) skip.push(argv[++i]);
    else {
      log(`verify: 不明な引数: ${argv[i]}`);
      return 2;
    }
  }
  const all = withPerf ? [...STEPS, PERF_STEP] : STEPS;
  if (list) {
    for (const step of all) log(step.name);
    return 0;
  }
  if (only !== null && skip.length > 0) {
    log('verify: --only と --skip は同時に指定できません');
    return 2;
  }
  const unknown = skip.find((name) => !all.some((s) => s.name === name));
  if (unknown !== undefined) {
    log(`verify: 不明な手順: ${unknown}`);
    return 2;
  }
  const steps =
    only === null ? all.filter((s) => !skip.includes(s.name)) : all.filter((s) => s.name === only);
  if (only !== null && steps.length === 0) {
    log(`verify: 不明な手順: ${only}`);
    return 2;
  }

  // Only our own lock is ever removed (a taken-over lock now belongs to another pid).
  const release = () => {
    if (d.lock.read()?.pid === d.pid) d.lock.remove();
  };
  const held = await takeLock(d);
  if (held === null) return 1;
  const startHead = held.info.head;
  const stopListening = d.onExit(release);
  try {
    log(`verify: HEAD ${startHead} ${held.branch}`);
    const { load1, cpus } = d.load();
    log(`verify: load average ${load1} / CPU ${cpus}`);
    for (const step of steps) {
      log(`verify: ${step.name} ...`);
      if (step.skipUnlessIntegrationTests && !hasIntegrationTests()) {
        log(`${step.name}: テストなし`);
      } else {
        if (step.name === 'integration' && env.SLOT_INT !== '1') {
          log(
            'integration: scripts/slot.int.test.ts は SLOT_INT=1 が無いので飛ばします（スロットのバケットを空にするため。ADR-0023）',
          );
        }
        const status = await exec(step.command, step.env);
        if (status !== 0) {
          log(`verify: FAIL ${step.name}`);
          return typeof status === 'number' && status !== 0 ? status : 1;
        }
      }
      log(`verify: ${step.name} OK`);
    }
    const endHead = short(d.git().head);
    if (endHead !== startHead) {
      log(`verify: FAIL HEAD が実行中に ${startHead} から ${endHead} に変わりました`);
      return 1;
    }
    log(`verify: OK ${startHead}`);
    return 0;
  } finally {
    release();
    stopListening();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2));
}
