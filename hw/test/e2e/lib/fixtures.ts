import path from 'node:path';

const fixtureFiles = path.resolve(__dirname, '../../fixtures/files');

export function fixturePath(...names: string[]): string | string[] {
  const paths = names.map((name) => path.join(fixtureFiles, name));
  return paths.length === 1 ? paths[0] : paths;
}
