import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor } from '@ankhorage/structure';

const structure = { kind: 'scalar', type: 'string' } as const satisfies StructureDescriptor;

console.log('valid:', JSON.stringify(validateValue(structure, 'Ankhorage')));
console.log('invalid:', JSON.stringify(validateValue(structure, 42)));
console.log('initial:', JSON.stringify(createInitialValue(structure)));
console.log(
  'set root:',
  JSON.stringify(applyMutation(structure, 'old', { kind: 'set', path: [], value: 'new' })),
);
console.log(
  'rejected:',
  JSON.stringify(applyMutation(structure, 'old', { kind: 'set', path: [], value: true })),
);
