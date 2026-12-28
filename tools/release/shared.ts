/**
 * Finished tiles, so that build machines don't have to make them again. Cloudflare stops a build
 * after 20 minutes, and making every layer can take nearly as long there.
 *
 *     node tools/fresh.ts && node tools/release/shared.ts     # shares the tiles of this folder
 *
 * They go to a branch of their own, which only ever has one commit. Beside them is what each layer
 * was made from, so tools/fresh.ts takes a layer only if it would make exactly the same one.
 * Without the branch, or without access to it, everything is made as usual.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '../..');
const BRANCH = 'claude/built-tiles';
const LIST = 'built.json';
const STAMPS = join(ROOT, 'node_modules/.cache/tiles');
/** What tools/fresh.ts makes. */
const FOLDERS = [
  'public/screens/map',
  ...['sports', 'tunnels', 'buildings', 'building-details', 'shopfronts', 'shop-goods', 'river', 'river-details', 'promenade', 'promenade-details', 'markings', 'trees'].map((l) => `public/tiles/${l}`),
];

/** What each shared layer was made from, by its name. Empty if there is nothing to take. */
export function sharedTiles(): Record<string, string> {
  const fetched = spawnSync('git', ['fetch', '--quiet', '--depth', '1', 'origin', `+refs/heads/${BRANCH}:refs/built-tiles`], {
    cwd: ROOT, timeout: 240_000, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (fetched.status !== 0) {
    console.log('No shared tiles to take.');
    return {};
  }
  const { status, stdout } = spawnSync('git', ['show', `refs/built-tiles:${LIST}`], { cwd: ROOT, encoding: 'utf8' });
  return status === 0 ? (JSON.parse(stdout) as Record<string, string>) : {};
}

/** Puts shared folders in place. */
export function takeShared(folders: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const git = spawn('git', ['archive', 'refs/built-tiles', ...folders], { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] });
    const tar = spawn('tar', ['-x', '-C', ROOT], { stdio: ['pipe', 'inherit', 'inherit'] });
    git.stdout.pipe(tar.stdin);
    const ends = [git, tar].map((p) => new Promise<boolean>((end) => {
      p.on('error', () => end(false));
      p.on('close', (code) => end(code === 0));
    }));
    void Promise.all(ends).then((good) => resolve(good.every(Boolean)));
  });
}

function share(): void {
  const work = mkdtempSync(join(tmpdir(), 'tiles-'));
  // An index of its own, so that nothing here touches the branch someone is working on.
  const env = { ...process.env, GIT_INDEX_FILE: join(work, 'index') };
  const git = (...args: string[]): string => {
    const { status, stdout, stderr } = spawnSync('git', args, { cwd: ROOT, env, encoding: 'utf8', maxBuffer: 1 << 28 });
    if (status !== 0) throw new Error(`git ${args[0]}: ${stderr}`);
    return stdout.trim();
  };
  const list = Object.fromEntries(readdirSync(STAMPS).map((name) => [name, readFileSync(join(STAMPS, name), 'utf8')]));
  writeFileSync(join(work, LIST), `${JSON.stringify(list, null, 1)}\n`);
  git('add', '--force', ...FOLDERS);
  git('update-index', '--add', '--cacheinfo', `100644,${git('hash-object', '-w', join(work, LIST))},${LIST}`);
  const commit = git('commit-tree', git('write-tree'), '-m', 'Tiles made by tools/fresh.ts');
  console.log(git('push', '--force', 'origin', `${commit}:refs/heads/${BRANCH}`) || `Shared ${Object.keys(list).length} layers as ${commit.slice(0, 8)}.`);
  rmSync(work, { recursive: true });
}

if (import.meta.main) share();
