import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import config from '../vitest.config.ts';
import { join } from 'node:path';
import {
  COVERAGE_LINES,
  findIntegrationTests,
  INTEGRATION_DIRS,
  main,
  meetsCoverage,
  STEPS,
} from './verify.mjs';
import { createFileLock } from './lib/verify-lock.mjs';

type Deps = Parameters<typeof main>[1];

type LockInfo = { pid: number; head: string; worktree: string; startedAt: string };

/** A fake machine: an in-memory lock file, a clock that only `sleep` advances, a fixed HEAD. */
function harness(overrides: Partial<NonNullable<Deps>> = {}) {
  const lines: string[] = [];
  const executed: string[] = [];
  const machine = {
    lockFile: null as LockInfo | null,
    alive: new Set<number>(),
    clock: 0,
    sleeps: [] as number[],
    head: 'aaaaaaa1111111111111111111111111111111111',
    exitHandlers: [] as Array<(signal?: string) => void>,
    onSleep: (() => {}) as (totalMs: number) => void,
  };
  const deps: NonNullable<Deps> = {
    exec: (command: string) => {
      executed.push(command);
      return 0;
    },
    log: (line: string) => lines.push(line),
    hasIntegrationTests: () => true,
    env: {},
    pid: 1000,
    worktree: '/work/self',
    now: () => machine.clock,
    sleep: async (ms: number) => {
      machine.sleeps.push(ms);
      machine.clock += ms;
      machine.onSleep(machine.clock);
    },
    isAlive: (pid: number) => machine.alive.has(pid),
    lock: {
      create: (info: LockInfo) => {
        if (machine.lockFile !== null) return false;
        machine.lockFile = info;
        return true;
      },
      read: () => machine.lockFile,
      remove: () => {
        machine.lockFile = null;
      },
    },
    git: () => ({ head: machine.head, branch: 'pbi/111' }),
    load: () => ({ load1: 2.5, cpus: 10 }),
    onExit: (handler: (signal?: string) => void) => {
      machine.exitHandlers.push(handler);
      return () => {
        machine.exitHandlers = machine.exitHandlers.filter((h) => h !== handler);
      };
    },
    ...overrides,
  };
  return { lines, executed, deps, machine };
}

const other: LockInfo = {
  pid: 2000,
  head: 'bbbbbbb',
  worktree: '/work/other',
  startedAt: '2026-11-24T00:00:00.000Z',
};

describe('verify', () => {
  it('全ての手順が成功すると、verify: OK と出して 0 を返す', async () => {
    const { lines, executed, deps } = harness();
    const code = await main([], deps);
    expect(code).toBe(0);
    expect(lines.at(-1)).toBe('verify: OK aaaaaaa');
    expect(executed).toHaveLength(STEPS.length);
  });

  it('手順が失敗すると、その名前を出して後の手順を流さず 0 以外を返す', async () => {
    let calls = 0;
    const { lines, deps } = harness({
      exec: () => {
        calls += 1;
        return calls === 6 ? 3 : 0;
      },
    });
    const code = await main([], deps);
    expect(code).toBe(3);
    expect(lines).toContain(`verify: FAIL ${STEPS[5].name}`);
    expect(lines.at(-1)).toBe(`verify: FAIL ${STEPS[5].name}`);
    expect(calls).toBe(6);
  });

  it('失敗した手順のコマンドが 0 を返しても、0 以外にならない場合は 1 を返す', async () => {
    const { deps } = harness({ exec: () => null });
    expect(await main([], deps)).toBe(1);
  });

  it('手順の順番は diff-check → typecheck → lint → format → docs → unit → integration → integration-seed → int-budget → build → e2e → perf-budget', async () => {
    expect(STEPS.map((s: { name: string }) => s.name)).toEqual([
      'diff-check',
      'typecheck',
      'lint',
      'format',
      'docs',
      'unit',
      'integration',
      'integration-seed',
      'int-budget',
      'build',
      'e2e',
      'perf-budget',
    ]);
    const { lines, deps } = harness();
    expect(await main(['--list'], deps)).toBe(0);
    expect(lines).toEqual([
      'diff-check',
      'typecheck',
      'lint',
      'format',
      'docs',
      'unit',
      'integration',
      'integration-seed',
      'int-budget',
      'build',
      'e2e',
      'perf-budget',
    ]);
  });

  it('結合テストは worker を 4 つまでにして流す', async () => {
    const integration = STEPS.find((s: { name: string }) => s.name === 'integration');
    expect(integration?.command).toBe(
      'pnpm exec vitest run --passWithNoTests .int.test.ts --maxWorkers=4',
    );
    const seed = STEPS.find((s: { name: string }) => s.name === 'integration-seed');
    expect(seed?.command).not.toContain('--maxWorkers');
  });

  it('integration-seed だけが SEED_INT=1 でシードのテストを流す', async () => {
    const seed = STEPS.find((s: { name: string }) => s.name === 'integration-seed');
    expect(seed).toMatchObject({
      command: 'pnpm exec vitest run src/shared/db/seed/seed.int.test.ts',
      env: { SEED_INT: '1' },
    });
    const integration = STEPS.find((s: { name: string }) => s.name === 'integration');
    expect(integration?.command).not.toContain('seed.int.test.ts');
    expect(integration).not.toHaveProperty('env');
    const received: Array<Record<string, string | undefined> | undefined> = [];
    const { deps } = harness({
      exec: ((_command: string, env?: Record<string, string>) => {
        received.push(env);
        return 0;
      }) as NonNullable<Deps>['exec'],
    });
    expect(await main(['--only', 'integration-seed'], deps)).toBe(0);
    expect(received).toEqual([{ SEED_INT: '1' }]);
  });

  it('docs の手順が format の次にあり、check-docs を流す', async () => {
    const names = STEPS.map((s: { name: string }) => s.name);
    expect(names.indexOf('docs')).toBe(names.indexOf('format') + 1);
    expect(names.indexOf('docs')).toBe(names.indexOf('unit') - 1);
    expect(STEPS.find((s: { name: string }) => s.name === 'docs')?.command).toBe(
      'node scripts/check-docs.mjs docs',
    );
  });

  it('verify.md の表が手順の一覧と同じ', async () => {
    const md = readFileSync(new URL('../docs/guides/verify.md', import.meta.url), 'utf8');
    const rows = md
      .split('\n')
      .map((l) => l.match(/^\|\s*`([a-z0-9-]+)`\s*\|\s*`([^`]+)`\s*\|/))
      .filter((m): m is RegExpMatchArray => m !== null)
      .map((m) => ({ name: m[1], command: m[2] }));
    expect(rows).toEqual(
      STEPS.map((s: { name: string; command: string }) => ({ name: s.name, command: s.command })),
    );
  });

  it('カバレッジの基準（行 80%）を下回ると unit が失敗する', async () => {
    expect(COVERAGE_LINES).toBe(80);
    expect(meetsCoverage(79.9)).toBe(false);
    expect(meetsCoverage(80.0)).toBe(true);
    const unit = STEPS.find((s: { name: string }) => s.name === 'unit');
    expect(unit?.command).toContain('--coverage');
  });

  it('vitest の設定のカバレッジの基準と対象が ADR-0024 と同じ', async () => {
    const coverage = config.test?.coverage;
    expect(coverage?.thresholds).toMatchObject({ lines: COVERAGE_LINES });
    expect(coverage?.include).toEqual(['src/**/model/**', 'src/shared/config/**']);
  });

  it('結合テストが無いときは integration が 0 で終わる', async () => {
    const { lines, executed, deps } = harness({ hasIntegrationTests: () => false });
    expect(await main(['--only', 'integration'], deps)).toBe(0);
    expect(lines).toContain('integration: テストなし');
    expect(executed).toEqual([]);
  });

  it('--only で 1 つの手順だけを流す', async () => {
    const { lines, executed, deps } = harness();
    expect(await main(['--only', 'unit'], deps)).toBe(0);
    expect(executed).toEqual([STEPS.find((s: { name: string }) => s.name === 'unit')?.command]);
    expect(lines.at(-1)).toBe('verify: OK aaaaaaa');
  });

  it('--skip removes exactly the named step', async () => {
    const { executed, deps } = harness();
    expect(await main(['--skip', 'e2e'], deps)).toBe(0);
    const all = STEPS.map((s: { command: string }) => s.command);
    expect(executed).toEqual(all.filter((c: string) => c !== 'pnpm e2e'));
    expect(executed).toHaveLength(all.length - 1);
  });

  it('--skip can be repeated', async () => {
    const { executed, deps } = harness();
    expect(await main(['--skip', 'e2e', '--skip', 'build'], deps)).toBe(0);
    expect(executed).not.toContain('pnpm e2e');
    expect(executed).not.toContain('pnpm build');
    expect(executed).toHaveLength(STEPS.length - 2);
  });

  it('--skip with an unknown step exits 2', async () => {
    const { lines, executed, deps, machine } = harness();
    expect(await main(['--skip', 'nope'], deps)).toBe(2);
    expect(lines).toEqual(['verify: 不明な手順: nope']);
    expect(executed).toEqual([]);
    expect(machine.lockFile).toBeNull();
  });

  it('--skip together with --only exits 2', async () => {
    const { lines, executed, deps } = harness();
    expect(await main(['--skip', 'e2e', '--only', 'unit'], deps)).toBe(2);
    expect(await main(['--only', 'unit', '--skip', 'e2e'], deps)).toBe(2);
    expect(lines).toHaveLength(2);
    expect(executed).toEqual([]);
  });

  it('a skipped run still holds the lock and records HEAD', async () => {
    const { lines, deps, machine } = harness();
    let held: LockInfo | null = null;
    const exec = () => {
      held = machine.lockFile;
      return 0;
    };
    expect(await main(['--skip', 'e2e'], { ...deps, exec })).toBe(0);
    expect(held).not.toBeNull();
    expect(lines).toContain('verify: HEAD aaaaaaa pbi/111');
    expect(lines.at(-1)).toBe('verify: OK aaaaaaa');
  });

  it('without --skip every step still runs', async () => {
    const { executed, deps } = harness();
    expect(await main([], deps)).toBe(0);
    expect(executed).toEqual(STEPS.map((s: { command: string }) => s.command));
    expect(executed).toContain('pnpm e2e');
  });

  it('--only に存在しない名前を渡すと、不明な手順と出して 2 を返す', async () => {
    const { lines, executed, deps } = harness();
    expect(await main(['--only', 'foo'], deps)).toBe(2);
    expect(lines).toEqual(['verify: 不明な手順: foo']);
    expect(executed).toEqual([]);
  });

  it('scripts/ の *.int.test.ts も結合テストとして見つける', async () => {
    const root = join(import.meta.dirname, '..');
    expect(INTEGRATION_DIRS).toContain('scripts');
    expect(INTEGRATION_DIRS).toContain('tests');
    expect(findIntegrationTests(join(root, 'scripts'))).toBe(true);
  });

  it('SLOT_INT=1 が無いとき、integration でスロットの結合テストを飛ばすと 1 行出す', async () => {
    const off = harness({ env: {} });
    await main(['--only', 'integration'], off.deps);
    expect(off.lines.filter((l: string) => l.includes('SLOT_INT=1'))).toHaveLength(1);
    const on = harness({ env: { SLOT_INT: '1' } });
    await main(['--only', 'integration'], on.deps);
    expect(on.lines.some((l: string) => l.includes('SLOT_INT=1'))).toBe(false);
  });

  it('perf-budget が e2e の後にある', async () => {
    const names = STEPS.map((s: { name: string }) => s.name);
    expect(names.indexOf('perf-budget')).toBe(names.indexOf('e2e') + 1);
    expect(STEPS.find((s: { name: string }) => s.name === 'perf-budget')?.command).toBe(
      'node scripts/perf/bundle.mjs',
    );
  });

  it('--with-perf を付けたときだけ perf が足される', async () => {
    const plain = harness();
    await main(['--list'], plain.deps);
    expect(plain.lines).not.toContain('perf');
    const withPerf = harness();
    expect(await main(['--list', '--with-perf'], withPerf.deps)).toBe(0);
    expect(withPerf.lines.at(-1)).toBe('perf');
    expect(withPerf.lines.slice(0, -1)).toEqual(plain.lines);
  });

  it('--only perf は --with-perf が無いと不明な手順で 2、あれば run.mjs だけを流す', async () => {
    const off = harness();
    expect(await main(['--only', 'perf'], off.deps)).toBe(2);
    expect(off.executed).toEqual([]);
    const on = harness();
    expect(await main(['--only', 'perf', '--with-perf'], on.deps)).toBe(0);
    expect(on.executed).toEqual(['node scripts/perf/run.mjs']);
  });

  it('another live verify holds the lock: waits, then runs after it is released', async () => {
    const { lines, executed, deps, machine } = harness();
    machine.lockFile = other;
    machine.alive.add(2000);
    let executedWhileLocked = false;
    machine.onSleep = (total) => {
      if (executed.length > 0 && machine.lockFile?.pid === 2000) executedWhileLocked = true;
      if (total >= 30_000) machine.lockFile = null;
    };
    expect(await main(['--only', 'unit'], deps)).toBe(0);
    expect(lines).toContain('verify: 別の verify（pid 2000、/work/other）が終わるまで待ちます');
    expect(machine.sleeps.every((ms) => ms === 10_000)).toBe(true);
    expect(executedWhileLocked).toBe(false);
    expect(executed).toHaveLength(1);
    expect(lines.indexOf('verify: unit ...')).toBeGreaterThan(
      lines.indexOf('verify: 別の verify（pid 2000、/work/other）が終わるまで待ちます'),
    );
  });

  it('a lock left by a dead process is taken over', async () => {
    const { lines, executed, deps, machine } = harness();
    machine.lockFile = { ...other, pid: 2001 };
    expect(await main(['--only', 'unit'], deps)).toBe(0);
    expect(lines).toContain('verify: 終わっていない verify（pid 2001）のロックを引き継ぎます');
    expect(machine.sleeps).toEqual([]);
    expect(executed).toHaveLength(1);
  });

  it('gives up after 60 minutes of waiting with exit 1', async () => {
    const { lines, executed, deps, machine } = harness();
    machine.lockFile = other;
    machine.alive.add(2000);
    expect(await main([], deps)).toBe(1);
    expect(lines.at(-1)).toBe('verify: 60 分待っても別の verify が終わりません');
    expect(executed).toEqual([]);
    expect(machine.clock).toBe(60 * 60_000 + 10_000);
    expect(lines.filter((l: string) => l.includes('待っています'))).toHaveLength(60);
  });

  it('waits up to exactly 60 minutes and runs if the lock is released then', async () => {
    const { executed, deps, machine } = harness();
    machine.lockFile = other;
    machine.alive.add(2000);
    machine.onSleep = (total) => {
      if (total === 60 * 60_000) machine.lockFile = null;
    };
    expect(await main(['--only', 'unit'], deps)).toBe(0);
    expect(executed).toHaveLength(1);
  });

  it('the lock is released on success, failure and signals', async () => {
    const ok = harness();
    expect(await main(['--only', 'unit'], ok.deps)).toBe(0);
    expect(ok.machine.lockFile).toBeNull();
    expect(ok.machine.exitHandlers).toEqual([]);

    const failing = harness({ exec: () => 7 });
    expect(await main(['--only', 'unit'], failing.deps)).toBe(7);
    expect(failing.machine.lockFile).toBeNull();

    for (const signal of ['SIGINT', 'SIGTERM', undefined]) {
      const h = harness({
        exec: () => {
          expect(h.machine.lockFile?.pid).toBe(1000);
          h.machine.exitHandlers.forEach((handler) => handler(signal));
          return 0;
        },
      });
      await main(['--only', 'unit'], h.deps);
      expect(h.machine.lockFile).toBeNull();
    }
  });

  it('a signal handler does not remove a lock that another pid now holds', async () => {
    const h = harness({
      exec: () => {
        h.machine.lockFile = other;
        h.machine.exitHandlers.forEach((handler) => handler('SIGTERM'));
        return 0;
      },
    });
    await main(['--only', 'unit'], h.deps);
    expect(h.machine.lockFile).toEqual(other);
  });

  it('prints the HEAD and the load average before the first step', async () => {
    const { lines, deps } = harness();
    await main(['--only', 'unit'], deps);
    expect(lines.slice(0, 3)).toEqual([
      'verify: HEAD aaaaaaa pbi/111',
      'verify: load average 2.5 / CPU 10',
      'verify: unit ...',
    ]);
  });

  it('fails when HEAD moved during the run', async () => {
    const h = harness({
      exec: () => {
        h.machine.head = 'ccccccc2222222222222222222222222222222222';
        return 0;
      },
    });
    expect(await main(['--only', 'unit'], h.deps)).toBe(1);
    expect(h.lines.at(-1)).toBe('verify: FAIL HEAD が実行中に aaaaaaa から ccccccc に変わりました');
    expect(h.lines.some((l: string) => l.startsWith('verify: OK'))).toBe(false);
    expect(h.machine.lockFile).toBeNull();
  });

  it('the OK line names the verified commit', async () => {
    const { lines, deps } = harness();
    expect(await main([], deps)).toBe(0);
    expect(lines.at(-1)).toBe('verify: OK aaaaaaa');
  });

  it('--list takes no lock', async () => {
    const { lines, deps, machine } = harness({
      lock: {
        create: () => {
          throw new Error('lock taken');
        },
        read: () => {
          throw new Error('lock read');
        },
        remove: () => {
          throw new Error('lock removed');
        },
      },
    });
    machine.lockFile = other;
    expect(await main(['--list'], deps)).toBe(0);
    expect(lines).toEqual(STEPS.map((s: { name: string }) => s.name));
    expect(machine.exitHandlers).toEqual([]);
  });

  it('the lock records pid, HEAD, worktree and start time', async () => {
    const { deps, machine } = harness();
    let seen: LockInfo | null = null;
    const exec = () => {
      seen = machine.lockFile;
      return 0;
    };
    await main(['--only', 'unit'], { ...deps, exec });
    expect(seen).toMatchObject({
      pid: 1000,
      head: 'aaaaaaa',
      worktree: '/work/self',
      startedAt: '1970-01-01T00:00:00.000Z',
    });
  });

  it('bad arguments take no lock', async () => {
    const { deps, machine } = harness();
    machine.lockFile = other;
    machine.alive.add(2000);
    expect(await main(['--only', 'foo'], deps)).toBe(2);
    expect(await main(['--bogus'], deps)).toBe(2);
    expect(machine.sleeps).toEqual([]);
  });

  it('HEAD is read after the lock is acquired, so a move during the wait is not a failure', async () => {
    const { lines, deps, machine } = harness();
    machine.lockFile = other;
    machine.alive.add(2000);
    machine.onSleep = () => {
      machine.head = 'ddddddd3333333333333333333333333333333333';
      machine.lockFile = null;
    };
    expect(await main(['--only', 'unit'], deps)).toBe(0);
    expect(lines).toContain('verify: HEAD ddddddd pbi/111');
    expect(lines.at(-1)).toBe('verify: OK ddddddd');
  });

  it('an unparsable lock younger than 5 s is treated as live', async () => {
    const { lines, executed, deps, machine } = harness();
    machine.lockFile = { pid: Number.NaN, young: true } as unknown as LockInfo;
    machine.onSleep = () => {
      machine.lockFile = null;
    };
    expect(await main(['--only', 'unit'], deps)).toBe(0);
    expect(lines.some((l: string) => l.includes('引き継ぎます'))).toBe(false);
    expect(lines.some((l: string) => l.includes('終わるまで待ちます'))).toBe(true);
    expect(executed).toHaveLength(1);
  });

  describe('createFileLock', () => {
    function fakeFs(files: Record<string, { text: string; mtimeMs: number }> = {}) {
      const calls: string[] = [];
      const fsOps = {
        writeFileSync: (path: string, text: string) => {
          calls.push(`write ${path}`);
          files[path] = { text, mtimeMs: 10_000 };
        },
        linkSync: (from: string, to: string) => {
          calls.push(`link ${from} ${to}`);
          if (files[to]) throw Object.assign(new Error('exists'), { code: 'EEXIST' });
          files[to] = files[from];
        },
        unlinkSync: (path: string) => {
          calls.push(`unlink ${path}`);
          delete files[path];
        },
        readFileSync: (path: string) => {
          if (!files[path]) throw Object.assign(new Error('none'), { code: 'ENOENT' });
          return files[path].text;
        },
        statSync: (path: string) => ({ mtimeMs: files[path].mtimeMs }),
      };
      return { calls, files, fsOps };
    }

    it('the lock appears with its full content (no empty window)', () => {
      const { calls, files, fsOps } = fakeFs();
      const lock = createFileLock('/g/insta-verify.lock', fsOps, () => 12_000);
      expect(lock.create({ ...other, pid: 1000 })).toBe(true);
      expect(calls).toEqual([
        'write /g/insta-verify.lock.1000.tmp',
        'link /g/insta-verify.lock.1000.tmp /g/insta-verify.lock',
        'unlink /g/insta-verify.lock.1000.tmp',
      ]);
      expect(JSON.parse(files['/g/insta-verify.lock'].text).pid).toBe(1000);
      expect(Object.keys(files)).toEqual(['/g/insta-verify.lock']);
    });

    it('create returns false and leaves no temp file when the lock exists', () => {
      const { files, fsOps } = fakeFs({
        '/g/insta-verify.lock': { text: JSON.stringify(other), mtimeMs: 0 },
      });
      const lock = createFileLock('/g/insta-verify.lock', fsOps, () => 12_000);
      expect(lock.create({ ...other, pid: 1000 })).toBe(false);
      expect(Object.keys(files)).toEqual(['/g/insta-verify.lock']);
    });

    it('reads an unparsable lock as young under 5 s old and as dead after that', () => {
      const { fsOps } = fakeFs({ '/g/insta-verify.lock': { text: '', mtimeMs: 10_000 } });
      const young = createFileLock('/g/insta-verify.lock', fsOps, () => 14_999).read();
      expect(young).toMatchObject({ young: true });
      expect(Number.isNaN(young?.pid)).toBe(true);
      const old = createFileLock('/g/insta-verify.lock', fsOps, () => 15_000).read();
      expect(old?.young).toBeUndefined();
      expect(Number.isNaN(old?.pid)).toBe(true);
    });
  });
});

describe('verify の diff-check（#147）', () => {
  const script = join(process.cwd(), 'scripts/diff-check.mjs');
  const sh = (cwd: string, ...args: string[]) =>
    spawnSync('git', args, {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' },
    });
  const must = (cwd: string, ...args: string[]) => {
    const r = sh(cwd, ...args);
    if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  };

  /** A throwaway repo: `origin/<base>` is a commit with a clean file; HEAD is on a branch from it. */
  function repo(opts: { base?: string; withOrigin?: boolean; content?: string } = {}) {
    const base = opts.base ?? 'main';
    const dir = mkdtempSync(join(tmpdir(), 'diff-check-'));
    must(dir, 'init', '-q', '-b', base);
    must(dir, 'config', 'user.email', 't@example.com');
    must(dir, 'config', 'user.name', 't');
    writeFileSync(join(dir, 'a.txt'), 'ok\n');
    must(dir, 'add', 'a.txt');
    must(dir, 'commit', '-q', '-m', 'base');
    if (opts.withOrigin !== false) must(dir, 'update-ref', `refs/remotes/origin/${base}`, 'HEAD');
    must(dir, 'switch', '-q', '-c', 'work');
    mkdirSync(join(dir, 'docs/test-reports/evidence/x'), { recursive: true });
    writeFileSync(join(dir, 'docs/test-reports/evidence/x/verify.txt'), opts.content ?? 'clean\n');
    must(dir, 'add', 'docs');
    must(dir, 'commit', '-q', '-m', 'evidence');
    return dir;
  }
  const run = (cwd: string) =>
    spawnSync('node', [script], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' },
    });
  const cleanup = (dir: string) => rmSync(dir, { recursive: true, force: true });

  it('行末に空白のある commit は diff-check で止まる', async () => {
    const dir = repo({ content: 'line one\ntrailing   \n' });
    try {
      const r = run(dir);
      expect(r.status).toBe(1);
      expect(r.stdout + r.stderr).toContain('docs/test-reports/evidence/x/verify.txt:2');
      // through verify: the step name and the exit code
      const { lines, deps } = harness({
        exec: (command: string) => {
          const [cmd, ...args] = command.split(' ');
          return spawnSync(
            cmd,
            args.map((a) => (a === 'scripts/diff-check.mjs' ? script : a)),
            {
              cwd: dir,
              stdio: 'ignore',
            },
          ).status;
        },
      });
      expect(await main(['--only', 'diff-check'], deps)).toBe(1);
      expect(lines).toContain('verify: FAIL diff-check');
    } finally {
      cleanup(dir);
    }
  });

  it('空白の無い commit は diff-check を通る', async () => {
    const dir = repo();
    try {
      expect(run(dir).status).toBe(0);
    } finally {
      cleanup(dir);
    }
  });

  it('insta.integrationBranch の値から比べる元を決める', async () => {
    const dir = repo({ base: 'm9/x', content: 'bad  \n' });
    try {
      must(dir, 'config', 'insta.integrationBranch', 'm9/x');
      const r = run(dir);
      expect(r.status).toBe(1);
      expect(r.stdout + r.stderr).toContain('verify.txt:1');
    } finally {
      cleanup(dir);
    }
  });

  it('比べる元が無いと diff-check は理由を出して止まる', async () => {
    const dir = repo({ withOrigin: false });
    try {
      const r = run(dir);
      expect(r.status).toBe(1);
      expect(r.stdout + r.stderr).toContain('diff-check: 比べる元がありません: origin/main');
    } finally {
      cleanup(dir);
    }
  });
});
