import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const isWin = process.platform === 'win32';

const res = isWin
  ? spawnSync('cmd.exe', ['/d', '/c', 'pocket.cmd', ...args], {
      cwd: rootDir,
      stdio: 'inherit',
    })
  : spawnSync('bash', ['pocket', ...args], {
      cwd: rootDir,
      stdio: 'inherit',
    });

if (res.error) {
  console.error(res.error.message);
  process.exit(1);
}
process.exit(res.status ?? 1);
