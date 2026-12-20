import { expect, test } from 'bun:test';

import type { StructureDescriptor } from '../../types/descriptor.js';
import type { StructureValue } from '../../types/value.js';

import { applyMutation } from './applyMutation.js';

const str = { kind: 'scalar', type: 'string' } as const;

const structure: StructureDescriptor = {
  kind: 'object',
  fields: {
    title: { value: str },
    note: { value: str, optional: true },
    list: { value: { kind: 'ordered-list', item: str } },
    tags: { value: { kind: 'set', member: { kind: 'enum', values: ['x', 'y'] } } },
    sizes: { value: { kind: 'value-map', key: str, value: { kind: 'scalar', type: 'number' } } },
    pages: {
      value: {
        kind: 'entity-registry',
        key: str,
        identityField: 'id',
        value: { kind: 'object', fields: { id: { value: str }, label: { value: str } } },
      },
    },
    source: {
      value: {
        kind: 'union',
        discriminator: 'kind',
        variants: [
          {
            kind: 'object',
            fields: { kind: { value: { kind: 'enum', values: ['a'] } }, a: { value: str } },
          },
          {
            kind: 'object',
            fields: { kind: { value: { kind: 'enum', values: ['b'] } }, b: { value: str } },
          },
        ],
      },
    },
  },
};

const current: StructureValue = {
  title: 'T',
  list: ['one', 'two', 'one'],
  tags: { x: true },
  sizes: { m: 2, s: 1 },
  pages: { home: { id: 'home', label: 'Home' } },
  source: { a: 'A', kind: 'a' },
};

const apply = (mutation: Parameters<typeof applyMutation>[2]) =>
  applyMutation(structure, current, mutation);

test('updates immutably and shares untouched branches', () => {
  const frozen = structuredClone(current);
  const result = apply({ kind: 'set', path: ['title'], value: 'U' });

  expect(result).toMatchObject({ ok: true, value: { title: 'U' } });
  expect(current).toEqual(frozen);
  if (result.ok)
    expect((result.value as Record<string, unknown>).sizes).toBe(
      (current as Record<string, unknown>).sizes,
    );
});

test('adds optional fields and removes them with unset, but never defaults a required one', () => {
  expect(apply({ kind: 'set', path: ['note'], value: 'n' })).toMatchObject({ ok: true });
  expect(apply({ kind: 'unset', path: ['title'] })).toMatchObject({ ok: false });
  expect(apply({ kind: 'set', path: ['note'], value: null })).toMatchObject({ ok: false });
});

test('preserves list order and duplicates and rejects gaps', () => {
  expect(apply({ kind: 'set', path: ['list', '1'], value: 'x' })).toMatchObject({
    value: { list: ['one', 'x', 'one'] },
  });
  expect(apply({ kind: 'unset', path: ['list', '0'] })).toMatchObject({
    value: { list: ['two', 'one'] },
  });
  expect(apply({ kind: 'set', path: ['list', '3'], value: 'new' })).toMatchObject({
    value: { list: ['one', 'two', 'one', 'new'] },
  });
  expect(apply({ kind: 'set', path: ['list', '5'], value: 'new' })).toMatchObject({ ok: false });
  expect(apply({ kind: 'set', path: ['list', '01'], value: 'new' })).toMatchObject({ ok: false });
});

test('moves a live ordered list immutably after a structural snapshot precondition', () => {
  const nestedStructure: StructureDescriptor = {
    kind: 'ordered-list',
    item: {
      kind: 'object',
      fields: {
        id: { value: str },
        meta: {
          value: {
            kind: 'object',
            fields: { rank: { value: { kind: 'scalar', type: 'number' } } },
          },
        },
      },
    },
  };
  const nestedCurrent = [
    { id: 'a', meta: { rank: 1 } },
    { id: 'b', meta: { rank: 2 } },
    { id: 'a', meta: { rank: 1 } },
  ] as const satisfies readonly StructureValue[];
  const expectedList = structuredClone(nestedCurrent);
  const result = applyMutation(nestedStructure, nestedCurrent, {
    kind: 'move-ordered-list-item',
    path: [],
    sourceIndex: 0,
    destinationIndex: 2,
    expectedList,
  });

  expect(result).toEqual({
    ok: true,
    value: [
      { id: 'b', meta: { rank: 2 } },
      { id: 'a', meta: { rank: 1 } },
      { id: 'a', meta: { rank: 1 } },
    ],
  });
  expect(nestedCurrent).toEqual(expectedList);
  if (result.ok && Array.isArray(result.value)) {
    expect(result.value[0]).toBe(nestedCurrent[1]);
  }
});

test('rejects stale, missing, invalid, and incompatible ordered-list move targets', () => {
  const move = {
    kind: 'move-ordered-list-item' as const,
    path: ['list'],
    sourceIndex: 0,
    destinationIndex: 2,
    expectedList: ['one', 'two', 'one'] as const,
  };

  expect(apply(move)).toEqual({
    ok: true,
    value: { ...current, list: ['two', 'one', 'one'] },
  });
  expect(apply({ ...move, expectedList: ['one', 'changed', 'one'] })).toMatchObject({ ok: false });
  expect(apply({ ...move, sourceIndex: -1 })).toMatchObject({ ok: false });
  expect(apply({ ...move, destinationIndex: 3 })).toMatchObject({ ok: false });
  expect(apply({ ...move, path: ['title'] })).toMatchObject({ ok: false });
  expect(
    applyMutation(
      {
        kind: 'object',
        fields: { list: { value: { kind: 'ordered-list', item: str }, optional: true } },
      },
      {},
      move,
    ),
  ).toMatchObject({ ok: false });
});

test('rejects ordered-list moves at existing non-list mutation dispatch boundaries', () => {
  const result = apply({
    kind: 'move-ordered-list-item',
    path: ['tags', 'x'],
    sourceIndex: 0,
    destinationIndex: 0,
    expectedList: ['x'],
  });

  expect(result).toMatchObject({ ok: false, diagnostic: { code: 'mutation-rejected' } });
  expect(current).toEqual({
    title: 'T',
    list: ['one', 'two', 'one'],
    tags: { x: true },
    sizes: { m: 2, s: 1 },
    pages: { home: { id: 'home', label: 'Home' } },
    source: { a: 'A', kind: 'a' },
  });
});

test('keeps set membership unique and constrained', () => {
  expect(apply({ kind: 'set', path: ['tags', 'x'], value: true })).toMatchObject({
    value: { tags: { x: true } },
  });
  expect(apply({ kind: 'set', path: ['tags', 'y'], value: true })).toMatchObject({
    value: { tags: { x: true, y: true } },
  });
  expect(apply({ kind: 'set', path: ['tags', 'z'], value: true })).toMatchObject({ ok: false });
  expect(apply({ kind: 'set', path: ['tags', 'y'], value: false })).toMatchObject({ ok: false });
  expect(apply({ kind: 'unset', path: ['tags', 'x'] })).toMatchObject({ value: { tags: {} } });
});

test('renames map keys atomically in place and rejects duplicates and wrong targets', () => {
  const renamed = apply({ kind: 'rename-key', path: ['sizes'], fromKey: 's', toKey: 'xs' });

  expect(renamed.ok && Object.keys((renamed.value as { sizes: object }).sizes)).toEqual([
    'm',
    'xs',
  ]);
  expect(apply({ kind: 'rename-key', path: ['sizes'], fromKey: 's', toKey: 'm' })).toMatchObject({
    ok: false,
  });
  expect(apply({ kind: 'rename-key', path: ['sizes'], fromKey: 'q', toKey: 'z' })).toMatchObject({
    ok: false,
  });
  expect(apply({ kind: 'rename-key', path: ['pages'], fromKey: 'home', toKey: 'h' })).toMatchObject(
    { ok: false },
  );
});

test('protects registry identity and requires key to match', () => {
  expect(apply({ kind: 'set', path: ['pages', 'home', 'id'], value: 'x' })).toMatchObject({
    ok: false,
  });
  expect(
    apply({ kind: 'set', path: ['pages', 'a'], value: { id: 'b', label: 'L' } }),
  ).toMatchObject({ ok: false });
  expect(apply({ kind: 'set', path: ['pages', 'home', 'label'], value: 'H' })).toMatchObject({
    ok: true,
  });
});

test('edits only the active union variant and replaces variants as a whole', () => {
  expect(apply({ kind: 'set', path: ['source', 'a'], value: 'Z' })).toMatchObject({ ok: true });
  expect(apply({ kind: 'set', path: ['source', 'b'], value: 'Z' })).toMatchObject({ ok: false });
  expect(apply({ kind: 'set', path: ['source'], value: { b: 'B', kind: 'b' } })).toMatchObject({
    ok: true,
  });
});

test('allows constrained string replacement but preserves opaque contents from structured edits', () => {
  const structure: StructureDescriptor = {
    kind: 'object',
    fields: {
      id: { value: { kind: 'constrained-string', segments: ['', '.', ''] } },
      props: { value: { kind: 'opaque' } },
    },
  };
  const current: StructureValue = { id: 'scope.name', props: { nested: { keep: true } } };

  expect(
    applyMutation(structure, current, { kind: 'set', path: ['id'], value: 'next.id' }),
  ).toEqual({ ok: true, value: { id: 'next.id', props: { nested: { keep: true } } } });
  expect(
    applyMutation(structure, current, { kind: 'set', path: ['id'], value: 'not-constrained' }),
  ).toMatchObject({ ok: false });
  expect(
    applyMutation(structure, current, { kind: 'set', path: ['props', 'nested'], value: {} }),
  ).toMatchObject({ ok: false, diagnostic: { code: 'mutation-rejected' } });
  expect(
    applyMutation(structure, current, { kind: 'set', path: ['props'], value: {} }),
  ).toMatchObject({ ok: false, diagnostic: { code: 'mutation-rejected' } });
  expect(
    applyMutation({ kind: 'opaque' }, current.props, { kind: 'set', path: [], value: {} }),
  ).toMatchObject({
    ok: false,
    diagnostic: { code: 'mutation-rejected' },
  });
});

test('rejects prototype keys, blank segments, unknown paths and scalar traversal', () => {
  expect(apply({ kind: 'set', path: ['sizes', '__proto__'], value: 1 })).toMatchObject({
    ok: false,
  });
  expect(apply({ kind: 'set', path: ['sizes', ' '], value: 1 })).toMatchObject({ ok: false });
  expect(apply({ kind: 'set', path: ['nope'], value: 1 })).toMatchObject({ ok: false });
  expect(apply({ kind: 'set', path: ['title', 'deeper'], value: 'x' })).toMatchObject({
    ok: false,
  });
  expect(apply({ kind: 'unset', path: [] })).toMatchObject({ ok: false });
});

test('materializes missing record containers only when the result stays valid', () => {
  const bare: StructureDescriptor = {
    kind: 'object',
    fields: { cfg: { value: { kind: 'value-map', key: str, value: str }, optional: true } },
  };

  expect(applyMutation(bare, {}, { kind: 'set', path: ['cfg', 'k'], value: 'v' })).toEqual({
    ok: true,
    value: { cfg: { k: 'v' } },
  });
  expect(applyMutation(bare, {}, { kind: 'unset', path: ['cfg', 'k'] })).toMatchObject({
    ok: false,
  });
});

test('rejects renaming a set member without changing or removing it', () => {
  const result = apply({ kind: 'rename-key', path: ['tags', 'x'], fromKey: 'x', toKey: 'y' });

  expect(result).toMatchObject({ ok: false, diagnostic: { code: 'mutation-rejected' } });
});
