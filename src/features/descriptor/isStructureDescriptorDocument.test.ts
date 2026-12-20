import { expect, test } from 'bun:test';

import { isSerializableSet } from './isSerializableSet.js';
import { isStructureDescriptor } from './isStructureDescriptor.js';
import { isStructureDescriptorDocument } from './isStructureDescriptorDocument.js';

const document = {
  protocolVersion: 1,
  packageName: '@example/owner',
  packageVersion: '1.0.0',
  roots: { app: 'App' },
  descriptors: {
    App: {
      id: 'App',
      descriptor: {
        kind: 'object',
        fields: { tags: { value: { kind: 'set', member: { kind: 'scalar', type: 'string' } } } },
      },
    },
  },
};

test('accepts a complete document and rejects unresolved local references', () => {
  expect(isStructureDescriptorDocument(document)).toBe(true);
  expect(
    isStructureDescriptorDocument({
      ...document,
      descriptors: {
        App: { id: 'App', descriptor: { id: 'Missing', kind: 'ref' } },
      },
    }),
  ).toBe(false);
});

test('defers package-qualified references to the resolver', () => {
  expect(isStructureDescriptor({ kind: 'ref', id: 'Color', packageName: '@example/shared' })).toBe(
    true,
  );
});

test('rejects non-string collection keys, duplicate enum members and unknown kinds', () => {
  expect(
    isStructureDescriptor({
      kind: 'value-map',
      key: { kind: 'scalar', type: 'number' },
      value: { kind: 'scalar', type: 'string' },
    }),
  ).toBe(false);
  expect(isStructureDescriptor({ kind: 'enum', values: ['a', 'a'] })).toBe(false);
  expect(isStructureDescriptor({ kind: 'tuple' })).toBe(false);
  expect(
    isStructureDescriptor({ kind: 'union', variants: [{ kind: 'scalar', type: 'null' }] }),
  ).toBe(false);
  expect(isStructureDescriptor({ kind: 'constrained-string', segments: ['', '.', ''] })).toBe(true);
  expect(isStructureDescriptor({ kind: 'constrained-string', segments: ['', ''] })).toBe(false);
  expect(isStructureDescriptor({ kind: 'opaque' })).toBe(true);
  expect(isStructureDescriptor({ kind: 'opaque', fields: {} })).toBe(false);
});

test('validates the serializable set representation', () => {
  expect(isSerializableSet({ a: true })).toBe(true);
  expect(isSerializableSet({ a: false })).toBe(false);
  expect(isSerializableSet(['a'])).toBe(false);
});
