import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export default function globalSetup(): void {
  const fixtureDir = path.resolve(__dirname, '../fixtures');
  const manifestPath = path.join(fixtureDir, 'MANIFEST.csv');
  const manifest = fs.readFileSync(manifestPath, 'utf8');
  const expected = manifest
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(',')[0]?.trim().replace(/^"|"$/g, ''))
    .filter((name): name is string => Boolean(name));
  const missing = expected.some((name) => !fs.existsSync(path.join(fixtureDir, 'files', name)));
  if (missing) {
    execFileSync('python3', [path.join(fixtureDir, 'make_fixtures.py')], { stdio: 'inherit' });
  }
}
