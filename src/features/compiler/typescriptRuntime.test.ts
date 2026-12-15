import { expect, test } from 'bun:test';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const compilerRoot = import.meta.dirname;

test('compiler modules never import the optional typescript peer at module load', async () => {
  const files = (await listSources(compilerRoot)).filter((file) => !file.endsWith('.test.ts'));
  const offenders = await Promise.all(
    files.map(async (file) => {
      const source = await readFile(file, 'utf8');
      const runtimeImport = /^import\s+(?!type\b)[^;]*?from\s+['"]typescript['"]/mu.test(source);
      return { file, runtimeImport };
    }),
  );

  expect(files.length).toBeGreaterThan(1);
  expect(offenders.filter(({ runtimeImport }) => runtimeImport)).toEqual([]);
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
