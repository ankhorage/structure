import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor, StructureValue } from '@ankhorage/structure';

const structure = {
  kind: 'ordered-list',
  item: { kind: 'scalar', type: 'string' },
} as const satisfies StructureDescriptor;

// Order and duplicates are significant.
const data = ['home', 'about', 'home'] as const satisfies StructureValue;

console.log('valid:', JSON.stringify(validateValue(structure, data)));
console.log('invalid:', JSON.stringify(validateValue(structure, ['home', 2])));
console.log('initial:', JSON.stringify(createInitialValue(structure)));
console.log(
  'replace index 1:',
  JSON.stringify(applyMutation(structure, data, { kind: 'set', path: ['1'], value: 'blog' })),
);
console.log(
  'append at length:',
  JSON.stringify(applyMutation(structure, data, { kind: 'set', path: ['3'], value: 'contact' })),
);
console.log(
  'remove index 0:',
  JSON.stringify(applyMutation(structure, data, { kind: 'unset', path: ['0'] })),
);
console.log(
  'move index 0 to 2 with current snapshot:',
  JSON.stringify(
    applyMutation(structure, data, {
      kind: 'move-ordered-list-item',
      path: [],
      sourceIndex: 0,
      destinationIndex: 2,
      expectedList: data,
    }),
  ),
);
console.log(
  'rejected (gap):',
  JSON.stringify(applyMutation(structure, data, { kind: 'set', path: ['9'], value: 'x' })),
);
