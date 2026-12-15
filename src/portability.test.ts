import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, test } from 'bun:test';

const sourceRoot = import.meta.dirname;

test('the portable core never reaches the compiler, TypeScript or Node platform modules', async () => {
  const files = (await listSources(sourceRoot)).filter(
    (file) =>
      !file.includes('/features/compiler/') &&
      !file.endsWith('/compiler.ts') &&
      !file.endsWith('/types/compiler.ts') &&
      !file.endsWith('.test.ts'),
  );
  const offenders = await Promise.all(
    files.map(async (file) => ({ file, imports: await readImports(file) })),
  );

  expect(files.length).toBeGreaterThan(10);
  expect(
    offenders.filter(({ imports }) =>
      imports.some(
        (specifier) =>
          specifier === 'typescript' ||
          specifier.startsWith('node:') ||
          specifier.includes('compiler') ||
          /(?:^|\/)(?:react|react-native|@ankhorage\/(?:contracts|zora|runtime|studio)\b)/u.test(
            specifier,
          ),
      ),
    ),
  ).toEqual([]);
});

async function listSources(directory: string): Promise<readonly string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry) =>
      entry.isDirectory()
        ? await listSources(join(directory, entry.name))
        : [join(directory, entry.name)],
    ),
  );
  return nested.flat().filter((file) => file.endsWith('.ts'));
}

async function readImports(file: string): Promise<readonly string[]> {
  const source = await readFile(file, 'utf8');
  return [...source.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/gu)].map((match) => match[1]);
}
