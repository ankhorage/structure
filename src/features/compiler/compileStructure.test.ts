import { afterEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { compileStructure } from './compileStructure.js';

const created: string[] = [];

afterEach(async () => {
  await Promise.all(created.splice(0).map((directory) => rm(directory, { recursive: true })));
});

test('compiles explicit roots into a deterministic document with a stable fingerprint', async () => {
  const directory = await createProject(SOURCE);
  const options = optionsFor(directory);

  const first = compileStructure(options);
  const second = compileStructure(options);
  const { descriptors } = first.document;

  expect(second).toEqual(first);
  expect(first.fingerprint).toMatch(/^sha256:[0-9a-f]{64}$/u);
  expect(first.document.roots).toEqual({ app: 'AppRoot' });
  expect(Object.keys(descriptors)).toEqual([...Object.keys(descriptors)].sort());
  expect(JSON.stringify(first.document)).toContain('"kind":"entity-registry"');
  expect(JSON.stringify(first.document)).toContain('"identityField":"id"');
  expect(JSON.stringify(first.document)).toContain('"kind":"value-map"');
  expect(JSON.stringify(first.document)).toContain('"kind":"set"');
  expect(JSON.stringify(first.document)).toContain('"kind":"ordered-list"');
  expect(JSON.stringify(first.document)).toContain('"discriminator":"kind"');
  expect(JSON.stringify(first.document)).toContain('"packageName":"@example/owner"');
  expect(JSON.stringify(first.document)).not.toContain(directory);
});

test('semantic changes alter the fingerprint', async () => {
  const before = compileStructure(optionsFor(await createProject(SOURCE)));
  const after = compileStructure(
    optionsFor(
      await createProject(SOURCE.replace("'light' | 'dark'", "'light' | 'dark' | 'auto'")),
    ),
  );

  expect(after.fingerprint).not.toBe(before.fingerprint);
});

test('treats open string unions as strings and keeps branded strings unsupported', async () => {
  const open = compileStructure(
    optionsFor(
      await createProject(
        "export type Open = 'known' | (string & {});\nexport interface AppRoot { readonly v: Open; }\n",
      ),
    ),
  );
  const branded = await createProject(
    "export type Brand = string & { readonly brand: 'x' };\nexport interface AppRoot { readonly v: Brand; }\n",
  );

  expect(open.document.descriptors.Open).toEqual({
    id: 'Open',
    descriptor: { kind: 'scalar', type: 'string' },
  });
  expect(() => compileStructure(optionsFor(branded))).toThrow(/Cannot generate field "v"/u);
});

test('preserves supported template strings and opaque unknown or record values without weakening their semantics', async () => {
  const compiled = compileStructure(
    optionsFor(
      await createProject(
        'export type CapabilityId = `${string}.${string}`;\n' +
          'export interface AppRoot { readonly id: CapabilityId; readonly props: Record<string, unknown>; readonly value: unknown; }\n',
      ),
    ),
  );
  const unsupported = await createProject(
    'export interface AppRoot { readonly id: `${number}.${string}`; }\n',
  );

  expect(compiled.document.descriptors.AppRoot).toMatchObject({
    descriptor: {
      fields: {
        id: { value: { kind: 'constrained-string', segments: ['', '.', ''] } },
        props: { value: { kind: 'opaque', type: 'object' } },
        value: { value: { kind: 'opaque' } },
      },
    },
  });
  expect(() => compileStructure(optionsFor(unsupported))).toThrow(
    /unsupported template-literal interpolation/u,
  );
});

test('refuses to discard declared fields from indexed opaque records', async () => {
  const mixed = await createProject(
    'export interface AppRoot { readonly name: string; readonly [key: string]: unknown; }\n',
  );

  expect(() => compileStructure(optionsFor(mixed))).toThrow(/unmarked string-indexed record/u);
});

test('fails closed for unsupported types, missing roots and type errors', async () => {
  const unsupported = await createProject('export interface AppRoot { readonly v: any; }\n');
  const tuple = await createProject('export interface AppRoot { readonly v: [string, number]; }\n');
  const missing = await createProject(SOURCE);
  const broken = await createProject('export interface AppRoot { readonly v: Missing; }\n');

  expect(() => compileStructure(optionsFor(unsupported))).toThrow(/unsupported TypeScript type/u);
  expect(() => compileStructure(optionsFor(tuple))).toThrow(/Tuple types are not supported/u);
  expect(() =>
    compileStructure({
      ...optionsFor(missing),
      roots: { app: { export: 'Nope', source: 'src/public.ts' } },
    }),
  ).toThrow(/cannot find exported type "Nope"/u);
  expect(() => compileStructure(optionsFor(broken))).toThrow(/public\.ts/u);
});

test('recognizes canonical wrappers by the structure package import identity', async () => {
  const directory = await createProject(
    "import type { ValueMap } from '@ankhorage/structure';\nexport interface AppRoot { readonly values: ValueMap<string, number>; }\n",
  );
  await rm(join(directory, 'node_modules/@ankhorage'), { recursive: true });
  await mkdir(join(directory, 'vendor'), { recursive: true });
  await writeFile(join(directory, 'vendor/structure.d.ts'), STRUCTURE_STUB);
  await writeFile(
    join(directory, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        paths: { '@ankhorage/structure': ['./vendor/structure.d.ts'] },
        skipLibCheck: true,
        strict: true,
        target: 'ESNext',
      },
      include: ['src/**/*.ts'],
    }),
  );

  expect(JSON.stringify(compileStructure(optionsFor(directory)).document)).toContain(
    '"kind":"value-map"',
  );
});

test('recognizes an empty recursive interface extending a canonical value map', async () => {
  const compiled = compileStructure(
    optionsFor(
      await createProject(
        "import type { ValueMap } from '@ankhorage/structure';\n" +
          'export interface RecursiveValues extends ValueMap<string, SerializableValue> {}\n' +
          'export type SerializableValue = string | readonly SerializableValue[] | RecursiveValues;\n' +
          'export interface AppRoot { readonly value: SerializableValue; }\n',
      ),
    ),
  );

  expect(JSON.stringify(compiled.document.descriptors.SerializableValue)).toContain(
    '"kind":"value-map"',
  );
  expect(JSON.stringify(compiled.document.descriptors.SerializableValue)).toContain(
    '"id":"SerializableValue"',
  );
});

test('recognizes a recursive interface with only its canonical map index signature', async () => {
  const compiled = compileStructure(
    optionsFor(
      await createProject(
        "import type { ValueMap } from '@ankhorage/structure';\n" +
          'export interface RecursiveValues extends ValueMap<string, SerializableValue> { readonly [key: string]: SerializableValue; }\n' +
          'export type SerializableValue = string | RecursiveValues;\n' +
          'export interface AppRoot { readonly value: SerializableValue; }\n',
      ),
    ),
  );

  expect(JSON.stringify(compiled.document.descriptors.SerializableValue)).toContain(
    '"kind":"value-map"',
  );
});

test('preserves named recursive union references in optional declared fields', async () => {
  const compiled = compileStructure(
    optionsFor(
      await createProject(
        "export type BindingExpression = { readonly kind: 'value'; readonly value: string } | { readonly kind: 'condition'; readonly condition?: BindingCondition };\n" +
          'export interface BindingCondition { readonly value?: BindingExpression; }\n' +
          'export interface BindingLifecycleBehavior { readonly value?: BindingExpression; }\n' +
          'export interface AppRoot { readonly condition: BindingCondition; readonly lifecycle: BindingLifecycleBehavior; }\n',
      ),
    ),
  );

  expect(compiled.document.descriptors.BindingExpression).toBeDefined();
  expect(compiled.document.descriptors.BindingCondition).toMatchObject({
    descriptor: {
      fields: { value: { optional: true, value: { id: 'BindingExpression', kind: 'ref' } } },
    },
  });
  expect(compiled.document.descriptors.BindingLifecycleBehavior).toMatchObject({
    descriptor: {
      fields: { value: { optional: true, value: { id: 'BindingExpression', kind: 'ref' } } },
    },
  });
  expect(JSON.stringify(compiled.document.descriptors.BindingExpression)).toContain(
    '"id":"BindingCondition"',
  );
});

test('refuses a recursive map interface with a narrower index value', async () => {
  const directory = await createProject(
    "import type { ValueMap } from '@ankhorage/structure';\n" +
      'export interface RecursiveValues extends ValueMap<string, string | number> { readonly [key: string]: string; }\n' +
      'export interface AppRoot { readonly value: RecursiveValues; }\n',
  );

  expect(() => compileStructure(optionsFor(directory))).toThrow(/unmarked string-indexed record/u);
});

function optionsFor(directory: string): Parameters<typeof compileStructure>[0] {
  return {
    directory,
    packageName: '@example/owner',
    packageVersion: '1.2.3',
    roots: { app: { export: 'AppRoot', source: 'src/public.ts' } },
  };
}

async function createProject(source: string): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'structure-compiler-'));
  created.push(directory);
  await mkdir(join(directory, 'src'), { recursive: true });
  await mkdir(join(directory, 'node_modules/@ankhorage/structure'), { recursive: true });
  await mkdir(join(directory, 'node_modules/@example/external'), { recursive: true });
  await writeFile(
    join(directory, 'node_modules/@ankhorage/structure/package.json'),
    JSON.stringify({ name: '@ankhorage/structure', types: './index.d.ts', version: '1.0.0' }),
  );
  await writeFile(join(directory, 'node_modules/@ankhorage/structure/index.d.ts'), STRUCTURE_STUB);
  await writeFile(
    join(directory, 'node_modules/@example/external/package.json'),
    JSON.stringify({ name: '@example/external', types: './index.d.ts', version: '1.0.0' }),
  );
  await writeFile(
    join(directory, 'node_modules/@example/external/index.d.ts'),
    'export interface ExternalConfig { readonly enabled: boolean; }\n',
  );
  await writeFile(
    join(directory, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        skipLibCheck: true,
        strict: true,
        target: 'ESNext',
      },
      include: ['src/**/*.ts'],
    }),
  );
  await writeFile(join(directory, 'src/public.ts'), source);
  return directory;
}

const STRUCTURE_STUB = `
export type EntityRegistry<K extends string, V, I extends Extract<keyof V, string> = never> =
  Readonly<Record<K, V>> & Readonly<Record<never, I>>;
export type ValueMap<K extends string, V> = Readonly<Record<K, V>>;
export type SerializableSet<T extends string = string> = Readonly<Partial<Record<T, true>>>;
`;

const SOURCE = `
import type { EntityRegistry, SerializableSet, ValueMap } from '@ankhorage/structure';
import type { ExternalConfig } from '@example/external';

export type Mode = 'light' | 'dark';

export interface Item {
  readonly id: string;
  readonly enabled?: boolean;
}

export type ItemRegistry = EntityRegistry<string, Item, 'id'>;
export type NumericValues = ValueMap<string, number>;
export type Membership = SerializableSet<'camera' | 'microphone'>;

export interface Tree {
  readonly label: string;
  readonly children?: readonly Tree[];
}

export interface LiteralSource { readonly kind: 'literal'; readonly value: string; }
export interface StateSource { readonly kind: 'state'; readonly path: string; }
export type Source = LiteralSource | StateSource;

export interface AppRoot {
  readonly mode: Mode;
  readonly items: ItemRegistry;
  readonly values: NumericValues;
  readonly membership: Membership;
  readonly ordered: readonly Item[];
  readonly tree?: Tree;
  readonly source: Source;
  readonly externalConfig?: ExternalConfig;
}
`;
