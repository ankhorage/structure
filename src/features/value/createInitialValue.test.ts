import { expect, test } from 'bun:test';

import type { StructureDescriptor } from '../../types/descriptor.js';

import { createInitialRegistryEntry } from './createInitialRegistryEntry.js';
import { createInitialValue } from './createInitialValue.js';
import { createUnionVariantValue } from './createUnionVariantValue.js';

const str = { kind: 'scalar', type: 'string' } as const;

test('creates required fields only and empty collections', () => {
  const structure: StructureDescriptor = {
    kind: 'object',
    fields: {
      name: { value: str },
      note: { value: str, optional: true },
      mode: { value: { kind: 'enum', values: ['a', 'b'] } },
      list: { value: { kind: 'ordered-list', item: str } },
      tags: { value: { kind: 'set', member: str } },
    },
  };

  expect(createInitialValue(structure)).toEqual({
    ok: true,
    value: { name: '', mode: 'a', list: [], tags: {} },
  });
});

test('creates the shortest valid constrained string and refuses to fabricate opaque values', () => {
  expect(createInitialValue({ kind: 'constrained-string', segments: ['', '.', ''] })).toEqual({
    ok: true,
    value: '.',
  });
  expect(createInitialValue({ kind: 'opaque' })).toMatchObject({
    ok: false,
    diagnostic: { code: 'unsupported-structure' },
  });
});

test('fails instead of expanding required self-references forever', () => {
  const resolveReference = (): StructureDescriptor => ({
    kind: 'object',
    fields: { self: { value: { id: 'Self', kind: 'ref' } } },
  });

  expect(createInitialValue({ kind: 'ref', id: 'Self' }, { resolveReference })).toMatchObject({
    ok: false,
    diagnostic: { code: 'limit-exceeded' },
  });
  expect(createInitialValue({ kind: 'ref', id: 'Self' })).toMatchObject({
    ok: false,
    diagnostic: { code: 'unresolved-reference' },
  });
});

test('materializes the registry identity field from the stable key', () => {
  const registry: StructureDescriptor = {
    kind: 'entity-registry',
    key: { kind: 'enum', values: ['a', 'b'] },
    identityField: 'id',
    value: {
      kind: 'object',
      fields: { id: { value: str }, n: { value: { kind: 'scalar', type: 'integer' } } },
    },
  };

  expect(createInitialRegistryEntry(registry, 'a')).toEqual({ ok: true, value: { id: 'a', n: 0 } });
  expect(createInitialRegistryEntry(registry, 'c')).toMatchObject({ ok: false });
  expect(createInitialRegistryEntry(str, 'a')).toMatchObject({ ok: false });
});

test('switches union variants keeping only structurally identical fields', () => {
  const variant = (kind: string, valueType: 'number' | 'string'): StructureDescriptor => ({
    kind: 'object',
    fields: {
      kind: { value: { kind: 'enum', values: [kind] } },
      same: { value: str },
      diff: { value: { kind: 'scalar', type: valueType } },
    },
  });
  const union: StructureDescriptor = {
    kind: 'union',
    discriminator: 'kind',
    variants: [variant('a', 'string'), variant('b', 'number')],
  };

  expect(createUnionVariantValue(union, 'b', { kind: 'a', same: 'keep', diff: 'drop' })).toEqual({
    ok: true,
    value: { diff: 0, kind: 'b', same: 'keep' },
  });
  expect(createUnionVariantValue(union, 'c', undefined)).toMatchObject({ ok: false });
});

test('fails instead of returning an initial value whose collection key cannot be resolved', () => {
  const unresolved: StructureDescriptor = {
    kind: 'object',
    fields: { map: { value: { kind: 'value-map', key: { id: 'Key', kind: 'ref' }, value: str } } },
  };

  expect(createInitialValue(unresolved)).toMatchObject({
    ok: false,
    diagnostic: { code: 'unresolved-reference' },
  });
});

test('does not carry an invalid current union field into the new variant', () => {
  const variant = (kind: string): StructureDescriptor => ({
    kind: 'object',
    fields: {
      kind: { value: { kind: 'enum', values: [kind] } },
      count: { value: { kind: 'scalar', type: 'integer' } },
    },
  });
  const union: StructureDescriptor = {
    kind: 'union',
    discriminator: 'kind',
    variants: [variant('a'), variant('b')],
  };

  expect(createUnionVariantValue(union, 'b', { kind: 'a', count: 1.5 })).toEqual({
    ok: true,
    value: { count: 0, kind: 'b' },
  });
  expect(createUnionVariantValue(union, 'b', { kind: 'a', count: 7 })).toEqual({
    ok: true,
    value: { count: 7, kind: 'b' },
  });
});
