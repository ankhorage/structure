import { afterEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createInitialValue } from '../value/createInitialValue.js';

import { compileStructure } from './compileStructure.js';

const created: string[] = [];

afterEach(async () => {
  await Promise.all(created.splice(0).map((directory) => rm(directory, { recursive: true })));
});

test('collapses a complete boolean domain into one scalar variant in heterogeneous unions', async () => {
  const compiled = await compileSourceAsync(
    'export type Value = null | boolean | number | string | readonly Value[];\n' +
      'export interface AppRoot { readonly value: Value; }\n',
  );

  expect(compiled.document.descriptors.Value.descriptor).toEqual({
    kind: 'union',
    variants: [
      { kind: 'scalar', type: 'boolean' },
      { kind: 'ordered-list', item: { id: 'Value', kind: 'ref' } },
      { kind: 'scalar', type: 'null' },
      { kind: 'scalar', type: 'number' },
      { kind: 'scalar', type: 'string' },
    ],
  });
});

test('keeps the boolean scalar alongside undefined, null and literal members', async () => {
  const compiled = await compileSourceAsync(
    'export interface AppRoot {\n' +
      '  readonly flags: readonly (boolean | undefined)[];\n' +
      '  readonly nullable: boolean | null;\n' +
      "  readonly mode: 'auto' | 'manual' | boolean;\n" +
      '}\n',
  );
  const boolean = { kind: 'scalar', type: 'boolean' };

  expect(compiled.document.descriptors.AppRoot.descriptor).toMatchObject({
    fields: {
      flags: { value: { kind: 'ordered-list', item: boolean } },
      nullable: {
        value: { kind: 'union', variants: [boolean, { kind: 'scalar', type: 'null' }] },
      },
      mode: {
        value: { kind: 'union', variants: [boolean, { kind: 'enum', values: ['auto', 'manual'] }] },
      },
    },
  });
});

test('keeps false as the initial value of collapsed boolean unions', async () => {
  const compiled = await compileSourceAsync(
    'export type Value = null | boolean | number | string | readonly Value[];\n' +
      'export interface AppRoot {\n' +
      '  readonly value: Value;\n' +
      "  readonly mode: 'auto' | 'manual' | boolean;\n" +
      "  readonly single: 'auto' | boolean;\n" +
      '  readonly count: 1 | 2 | boolean;\n' +
      '  readonly nullable: boolean | null;\n' +
      '}\n',
  );

  expect(createRootInitialValue(compiled)).toEqual({
    ok: true,
    value: { count: false, mode: false, nullable: false, single: false, value: false },
  });
});

test('keeps the initial value of a variant that sorts before the boolean domain', async () => {
  const compiled = await compileSourceAsync(
    'export interface Named { readonly name: string; }\n' +
      'export interface AppRoot {\n' +
      "  readonly literal: 'auto' | boolean | readonly string[];\n" +
      '  readonly reference: Named | boolean;\n' +
      '}\n',
  );

  expect(createRootInitialValue(compiled)).toEqual({
    ok: true,
    value: { literal: 'auto', reference: false },
  });
});

test('preserves singleton boolean literals', async () => {
  const compiled = await compileSourceAsync(
    'export interface AppRoot {\n' +
      '  readonly on: true;\n' +
      '  readonly off: false;\n' +
      '  readonly optionalOn?: true;\n' +
      '  readonly mixed: true | string;\n' +
      '  readonly nullableOff: false | null;\n' +
      '}\n',
  );

  expect(compiled.document.descriptors.AppRoot.descriptor).toMatchObject({
    fields: {
      on: { value: { kind: 'enum', values: [true] } },
      off: { value: { kind: 'enum', values: [false] } },
      optionalOn: { value: { kind: 'enum', values: [true] } },
      mixed: {
        value: {
          kind: 'union',
          variants: [
            { kind: 'enum', values: [true] },
            { kind: 'scalar', type: 'string' },
          ],
        },
      },
      nullableOff: { value: { kind: 'enum', values: [false, null] } },
    },
  });
});

function createRootInitialValue(
  compiled: ReturnType<typeof compileStructure>,
): ReturnType<typeof createInitialValue> {
  const { descriptors } = compiled.document;
  const definitions = new Map(Object.entries(descriptors));
  return createInitialValue(descriptors.AppRoot.descriptor, {
    resolveReference: ({ id }) => definitions.get(id)?.descriptor,
  });
}

async function compileSourceAsync(source: string): Promise<ReturnType<typeof compileStructure>> {
  const directory = await mkdtemp(join(tmpdir(), 'structure-compiler-boolean-'));
  created.push(directory);
  await mkdir(join(directory, 'src'), { recursive: true });
  await writeFile(
    join(directory, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { strict: true }, include: ['src/**/*.ts'] }),
  );
  await writeFile(join(directory, 'src/public.ts'), source);
  return compileStructure({
    directory,
    packageName: '@example/owner',
    packageVersion: '1.2.3',
    roots: { app: { export: 'AppRoot', source: 'src/public.ts' } },
  });
}
