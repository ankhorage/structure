import { expect, test } from 'bun:test';

import type { StructureDescriptorDocument } from '../../types/descriptor.js';

import { createStructureReferenceResolver } from './createStructureReferenceResolver.js';
import { resolveStructure } from './resolveStructure.js';

const shared: StructureDescriptorDocument = {
  protocolVersion: 1,
  packageName: '@example/shared',
  packageVersion: '1.0.0',
  roots: { box: 'Box' },
  descriptors: {
    Box: {
      id: 'Box',
      descriptor: { kind: 'object', fields: { color: { value: { id: 'Color', kind: 'ref' } } } },
    },
    Color: { id: 'Color', descriptor: { kind: 'enum', values: ['red'] } },
  },
};

const app: StructureDescriptorDocument = {
  protocolVersion: 1,
  packageName: '@example/app',
  packageVersion: '1.0.0',
  roots: { box: 'AppBox', loop: 'Loop' },
  descriptors: {
    AppBox: {
      id: 'AppBox',
      descriptor: { id: 'Box', kind: 'ref', packageName: '@example/shared' },
    },
    Loop: { id: 'Loop', descriptor: { id: 'Loop', kind: 'ref' } },
  },
};

test('follows a root alias into a foreign package and qualifies its nested references', () => {
  const resolved = resolveStructure(app, 'box', createStructureReferenceResolver(shared));

  expect(resolved).toEqual({
    ok: true,
    structure: {
      kind: 'object',
      fields: {
        color: { value: { id: 'Color', kind: 'ref', packageName: '@example/shared' } },
      },
    },
  });
});

test('reports unknown roots, unresolved owners and cyclic aliases explicitly', () => {
  expect(resolveStructure(app, 'nope')).toMatchObject({
    ok: false,
    diagnostic: { code: 'unresolved-reference' },
  });
  expect(resolveStructure(app, 'box')).toMatchObject({
    ok: false,
    diagnostic: { code: 'unresolved-reference' },
  });
  expect(resolveStructure(app, 'loop')).toMatchObject({
    ok: false,
    diagnostic: { code: 'cyclic-reference' },
  });
});

test('does not resolve inherited object properties as descriptors', () => {
  const resolve = createStructureReferenceResolver(shared);

  expect(resolve({ kind: 'ref', id: 'toString' })).toBeUndefined();
  expect(resolveStructure(shared, 'constructor')).toMatchObject({ ok: false });
});

test('qualifies references without changing reference-free descriptor leaves', () => {
  const document: StructureDescriptorDocument = {
    protocolVersion: 1,
    packageName: '@example/leaves',
    packageVersion: '1.0.0',
    roots: { constrained: 'Constrained', opaque: 'Opaque' },
    descriptors: {
      Constrained: {
        id: 'Constrained',
        descriptor: { kind: 'constrained-string', segments: ['', '.', ''] },
      },
      Opaque: { id: 'Opaque', descriptor: { kind: 'opaque', type: 'object' } },
    },
  };
  const resolve = createStructureReferenceResolver(document);

  expect(resolve({ id: 'Constrained', kind: 'ref', packageName: '@example/leaves' })).toEqual(
    document.descriptors.Constrained.descriptor,
  );
  expect(resolve({ id: 'Opaque', kind: 'ref', packageName: '@example/leaves' })).toEqual(
    document.descriptors.Opaque.descriptor,
  );
});
