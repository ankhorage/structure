import { expect, test } from 'bun:test';

import type { StructureDescriptor } from '../../types/descriptor.js';
import type { StructureValue } from '../../types/value.js';

import { applyMutation } from './applyMutation.js';

const str = { kind: 'scalar', type: 'string' } as const;
const num = { kind: 'scalar', type: 'number' } as const;

const union = (...variants: readonly StructureDescriptor[]): StructureDescriptor => ({
  kind: 'union',
  variants,
});

const text: StructureDescriptor = {
  kind: 'object',
  fields: { note: { value: str, optional: true }, text: { value: str } },
};
const count: StructureDescriptor = { kind: 'object', fields: { count: { value: num } } };

const structure: StructureDescriptor = {
  kind: 'object',
  fields: { content: { value: union(str, text, count) }, other: { value: count } },
};

test('edits the only matching variant immutably and shares untouched branches', () => {
  const current = { content: { text: 'a' }, other: { count: 1 } } satisfies StructureValue;
  const frozen = structuredClone(current);
  const result = applyMutation(structure, current, {
    kind: 'set',
    path: ['content', 'text'],
    value: 'b',
  });

  expect(result).toEqual({ ok: true, value: { content: { text: 'b' }, other: { count: 1 } } });
  expect(current).toEqual(frozen);
  if (result.ok) expect((result.value as typeof current).other).toBe(current.other);
  expect(
    applyMutation(structure, current, { kind: 'set', path: ['content', 'note'], value: 'n' }),
  ).toMatchObject({ ok: true, value: { content: { note: 'n', text: 'a' } } });
});

test('rejects nested paths outside the matched variant and invalid results', () => {
  const current: StructureValue = { text: 'a' };
  const edit = (path: readonly string[], value: StructureValue) =>
    applyMutation(union(text, count), current, { kind: 'set', path, value });

  expect(edit(['count'], 1)).toMatchObject({ ok: false });
  expect(edit(['text'], 1)).toMatchObject({ ok: false });
  expect(edit(['__proto__'], 'x')).toMatchObject({ ok: false });
  expect(
    applyMutation(union(text, count), current, { kind: 'unset', path: ['text'] }),
  ).toMatchObject({ ok: false });
});

test('rejects ambiguous, unmatched and missing current values', () => {
  const set = { kind: 'set', path: ['text'], value: 'b' } as const;

  expect(applyMutation(union(text, text), { text: 'a' }, set)).toMatchObject({
    ok: false,
    diagnostic: { message: 'The current value matches more than one union variant.' },
  });
  for (const current of [{ text: 1 }, undefined]) {
    expect(applyMutation(union(text, count), current, set)).toMatchObject({
      ok: false,
      diagnostic: { message: 'The current value matches none of the union variants.' },
    });
  }
});

test('validates the result against the union rather than only the matched variant', () => {
  const boxed = (value: StructureDescriptor): StructureDescriptor => ({
    kind: 'object',
    fields: { value: { value } },
  });

  expect(
    applyMutation(
      union(boxed(str), boxed(num)),
      { value: 'a' },
      { kind: 'set', path: ['value'], value: 1 },
    ),
  ).toEqual({ ok: true, value: { value: 1 } });
});

test('resolves referenced and nested union variants', () => {
  const resolveReference = () => text;

  expect(
    applyMutation(
      union(str, union({ kind: 'ref', id: 'Text' }, count)),
      { text: 'a' },
      { kind: 'set', path: ['text'], value: 'b' },
      { resolveReference },
    ),
  ).toEqual({ ok: true, value: { text: 'b' } });
});

test('moves and renames through the matched variant', () => {
  const list: StructureDescriptor = { kind: 'ordered-list', item: str };
  const map: StructureDescriptor = { kind: 'value-map', key: str, value: str };

  expect(
    applyMutation(union(str, list), ['a', 'b'], {
      kind: 'move-ordered-list-item',
      path: [],
      sourceIndex: 0,
      destinationIndex: 1,
      expectedList: ['a', 'b'],
    }),
  ).toEqual({ ok: true, value: ['b', 'a'] });
  expect(
    applyMutation(
      union(str, map),
      { a: 'A' },
      {
        kind: 'rename-key',
        path: [],
        fromKey: 'a',
        toKey: 'b',
      },
    ),
  ).toEqual({ ok: true, value: { b: 'A' } });
});

test('keeps whole-value replacement and removal independent of variant matching', () => {
  expect(
    applyMutation(
      union(text, text, count),
      { text: 'a' },
      {
        kind: 'set',
        path: [],
        value: { count: 2 },
      },
    ),
  ).toEqual({ ok: true, value: { count: 2 } });
});
