import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor } from '@ankhorage/structure';

const structure = { kind: 'scalar', type: 'integer' } as const satisfies StructureDescriptor;

console.log('valid:', JSON.stringify(validateValue(structure, 7)));
console.log('invalid (fraction):', JSON.stringify(validateValue(structure, 7.5)));
console.log('initial:', JSON.stringify(createInitialValue(structure)));
console.log(
  'rejected:',
  JSON.stringify(applyMutation(structure, 7, { kind: 'set', path: [], value: 0.1 })),
);
