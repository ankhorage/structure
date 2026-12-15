import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor } from '@ankhorage/structure';

const structure = { kind: 'scalar', type: 'boolean' } as const satisfies StructureDescriptor;

console.log('valid:', JSON.stringify(validateValue(structure, true)));
console.log('invalid:', JSON.stringify(validateValue(structure, 'true')));
console.log('initial:', JSON.stringify(createInitialValue(structure)));
console.log(
  'toggle:',
  JSON.stringify(applyMutation(structure, true, { kind: 'set', path: [], value: false })),
);
