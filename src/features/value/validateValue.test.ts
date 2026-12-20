import { expect, test } from 'bun:test';

import type { StructureDescriptor } from '../../types/descriptor.js';

import { validateValue } from './validateValue.js';

const str = { kind: 'scalar', type: 'string' } as const;

test('distinguishes missing, null and optional fields', () => {
  const structure: StructureDescriptor = {
    kind: 'object',
    fields: { a: { value: str, optional: true }, b: { value: { kind: 'scalar', type: 'null' } } },
  };

  expect(validateValue(structure, { b: null })).toEqual({ ok: true });
  expect(validateValue(structure, { a: null, b: null })).toMatchObject({ ok: false });
  expect(validateValue(structure, { a: 'x' })).toMatchObject({
    ok: false,
    diagnostics: [{ path: ['b'] }],
  });
});

test('rejects non-finite numbers, unsafe integers and unknown fields', () => {
  expect(validateValue({ kind: 'scalar', type: 'number' }, Number.NaN).ok).toBe(false);
  expect(validateValue({ kind: 'scalar', type: 'integer' }, 2 ** 60).ok).toBe(false);
  expect(validateValue({ kind: 'object', fields: {} }, { extra: 1 }).ok).toBe(false);
});

test('validates constrained strings and opaque serializable contents without exposing their shape', () => {
  const constrained: StructureDescriptor = {
    kind: 'constrained-string',
    segments: ['', '.', ''],
  };
  const opaque: StructureDescriptor = { kind: 'opaque' };
  const opaqueRecord: StructureDescriptor = { kind: 'opaque', type: 'object' };
  const cyclic: { self?: unknown } = {};
  cyclic.self = cyclic;

  expect(validateValue(constrained, 'scope.name')).toEqual({ ok: true });
  expect(validateValue(constrained, 'scope').ok).toBe(false);
  expect(
    validateValue({ kind: 'constrained-string', segments: ['', '.', '-', ''] }, 'prefix-tail').ok,
  ).toBe(false);
  expect(validateValue(opaque, { nested: ['value', { enabled: true }] })).toEqual({ ok: true });
  expect(validateValue(opaqueRecord, { nested: ['value', { enabled: true }] })).toEqual({
    ok: true,
  });
  expect(validateValue(opaqueRecord, 'value').ok).toBe(false);
  expect(validateValue(opaqueRecord, ['value']).ok).toBe(false);
  expect(validateValue(opaque, { missing: undefined }).ok).toBe(false);
  expect(validateValue(opaque, cyclic).ok).toBe(false);
});

test('keeps list order and duplicates and reports item paths', () => {
  const list: StructureDescriptor = { kind: 'ordered-list', item: str };

  expect(validateValue(list, ['a', 'a'])).toEqual({ ok: true });
  expect(validateValue(list, ['a', 1])).toMatchObject({ diagnostics: [{ path: ['1'] }] });
});

test('requires registry identity fields to equal their keys', () => {
  const registry: StructureDescriptor = {
    kind: 'entity-registry',
    key: str,
    identityField: 'id',
    value: { kind: 'object', fields: { id: { value: str } } },
  };

  expect(validateValue(registry, { a: { id: 'a' } })).toEqual({ ok: true });
  expect(validateValue(registry, { a: { id: 'b' } })).toMatchObject({
    diagnostics: [{ path: ['a', 'id'] }],
  });
});

test('rejects blank and prototype keys in collections', () => {
  const map: StructureDescriptor = { kind: 'value-map', key: str, value: str };

  expect(validateValue(map, { ' ': 'x' }).ok).toBe(false);
  expect(validateValue(map, JSON.parse('{"__proto__":"x"}')).ok).toBe(false);
});

test('selects discriminated variants and matches open unions by any variant', () => {
  const discriminated: StructureDescriptor = {
    kind: 'union',
    discriminator: 'kind',
    variants: [
      { kind: 'object', fields: { kind: { value: { kind: 'enum', values: ['a'] } } } },
      {
        kind: 'object',
        fields: {
          kind: { value: { kind: 'enum', values: ['b'] } },
          n: { value: { kind: 'scalar', type: 'number' } },
        },
      },
    ],
  };
  const open: StructureDescriptor = {
    kind: 'union',
    variants: [str, { kind: 'scalar', type: 'null' }],
  };

  expect(validateValue(discriminated, { kind: 'b', n: 1 })).toEqual({ ok: true });
  expect(validateValue(discriminated, { kind: 'a', n: 1 }).ok).toBe(false);
  expect(validateValue(open, null)).toEqual({ ok: true });
  expect(validateValue(open, 1).ok).toBe(false);
});

test('rejects discriminated unions without unique literal discriminators', () => {
  const ambiguous: StructureDescriptor = {
    kind: 'union',
    discriminator: 'kind',
    variants: [
      { kind: 'object', fields: { kind: { value: { kind: 'enum', values: ['a'] } } } },
      { kind: 'object', fields: { kind: { value: { kind: 'enum', values: ['a'] } } } },
    ],
  };

  expect(validateValue(ambiguous, { kind: 'a' })).toMatchObject({
    diagnostics: [{ code: 'unsupported-structure' }],
  });
});

test('fails closed on unresolved, cyclic and over-deep structures', () => {
  const ref = { id: 'A', kind: 'ref' } as const;
  const selfUnion: StructureDescriptor = { kind: 'union', variants: [ref, str] };
  const tree: StructureDescriptor = {
    kind: 'object',
    fields: { next: { value: { id: 'Tree', kind: 'ref' }, optional: true } },
  };
  const resolveReference = (reference: { readonly id: string }): StructureDescriptor | undefined =>
    reference.id === 'A' ? selfUnion : reference.id === 'Tree' ? tree : undefined;
  const deep = Array.from({ length: 200 }).reduce<unknown>((value) => ({ next: value }), {});

  expect(validateValue(ref, 'x')).toMatchObject({
    diagnostics: [{ code: 'unresolved-reference' }],
  });
  expect(validateValue(ref, 5, { resolveReference }).ok).toBe(false);
  expect(validateValue({ kind: 'ref', id: 'Tree' }, deep, { resolveReference })).toMatchObject({
    diagnostics: [{ code: 'limit-exceeded' }],
  });
});

test('rejects sparse array holes and explicit undefined while accepting absent optional fields', () => {
  const list: StructureDescriptor = { kind: 'ordered-list', item: str };
  const object: StructureDescriptor = {
    kind: 'object',
    fields: { a: { value: str, optional: true }, b: { value: str } },
  };
  // eslint-disable-next-line no-sparse-arrays
  const sparse = ['a', , 'c'];

  expect(validateValue(list, sparse)).toMatchObject({ ok: false, diagnostics: [{ path: ['1'] }] });
  expect(validateValue(list, ['a', undefined])).toMatchObject({ ok: false });
  expect(validateValue(object, { b: 'x' })).toEqual({ ok: true });
  expect(validateValue(object, { a: undefined, b: 'x' })).toMatchObject({
    ok: false,
    diagnostics: [{ path: ['a'] }],
  });
  expect(validateValue(object, { b: undefined })).toMatchObject({
    ok: false,
    diagnostics: [{ path: ['b'] }],
  });
});
