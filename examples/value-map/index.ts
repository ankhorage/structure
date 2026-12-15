import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor, StructureValue } from '@ankhorage/structure';

const structure = {
  kind: 'value-map',
  key: { kind: 'scalar', type: 'string' },
  value: { kind: 'scalar', type: 'number' },
} as const satisfies StructureDescriptor;

const data: StructureValue = { small: 8, large: 24 };

console.log('valid:', JSON.stringify(validateValue(structure, data)));
console.log('invalid:', JSON.stringify(validateValue(structure, { small: 'x' })));
console.log('initial:', JSON.stringify(createInitialValue(structure)));
console.log(
  'add key:',
  JSON.stringify(applyMutation(structure, data, { kind: 'set', path: ['medium'], value: 16 })),
);
console.log(
  'rename key (order kept):',
  JSON.stringify(
    applyMutation(structure, data, {
      kind: 'rename-key',
      path: [],
      fromKey: 'small',
      toKey: 'tiny',
    }),
  ),
);
console.log(
  'rejected rename (duplicate):',
  JSON.stringify(
    applyMutation(structure, data, {
      kind: 'rename-key',
      path: [],
      fromKey: 'small',
      toKey: 'large',
    }),
  ),
);
console.log(
  'rejected key:',
  JSON.stringify(applyMutation(structure, data, { kind: 'set', path: ['__proto__'], value: 1 })),
);
