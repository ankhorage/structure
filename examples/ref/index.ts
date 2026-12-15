import {
  createInitialValue,
  createStructureReferenceResolver,
  resolveStructure,
  validateValue,
} from '@ankhorage/structure';
import type { StructureDescriptorDocument } from '@ankhorage/structure';

// Local references plus one package-qualified reference into another document.
const shared: StructureDescriptorDocument = {
  protocolVersion: 1,
  packageName: '@example/shared',
  packageVersion: '1.0.0',
  roots: { color: 'Color' },
  descriptors: { Color: { id: 'Color', descriptor: { kind: 'enum', values: ['red', 'blue'] } } },
};

const document: StructureDescriptorDocument = {
  protocolVersion: 1,
  packageName: '@example/app',
  packageVersion: '1.0.0',
  roots: { tree: 'Tree' },
  descriptors: {
    Tree: {
      id: 'Tree',
      descriptor: {
        kind: 'object',
        fields: {
          label: { value: { kind: 'scalar', type: 'string' } },
          color: { value: { kind: 'ref', id: 'Color', packageName: '@example/shared' } },
          // Recursive: each level consumes a child value, so this terminates.
          children: {
            value: { kind: 'ordered-list', item: { kind: 'ref', id: 'Tree' } },
            optional: true,
          },
        },
      },
    },
  },
};

const resolveReference = createStructureReferenceResolver(
  document,
  createStructureReferenceResolver(shared),
);
const resolved = resolveStructure(document, 'tree', resolveReference);
console.log(
  'resolved root kind:',
  resolved.ok ? resolved.structure.kind : resolved.diagnostic.message,
);
console.log('missing root:', JSON.stringify(resolveStructure(document, 'nope')));

if (resolved.ok) {
  const tree = { label: 'root', color: 'red', children: [{ label: 'leaf', color: 'blue' }] };
  console.log(
    'valid:',
    JSON.stringify(validateValue(resolved.structure, tree, { resolveReference })),
  );
  console.log(
    'invalid nested:',
    JSON.stringify(
      validateValue(
        resolved.structure,
        { label: 'r', color: 'red', children: [{ label: 'l', color: 'green' }] },
        { resolveReference },
      ),
    ),
  );
  console.log(
    'unresolved foreign package:',
    JSON.stringify(
      validateValue(resolved.structure, tree, {
        resolveReference: createStructureReferenceResolver(document),
      }),
    ),
  );
  console.log(
    'initial:',
    JSON.stringify(createInitialValue(resolved.structure, { resolveReference })),
  );
}
