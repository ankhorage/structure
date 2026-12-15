import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor } from '@ankhorage/structure';

const structure = {
  kind: 'enum',
  values: ['development', 'production'],
} as const satisfies StructureDescriptor;

console.log('valid:', JSON.stringify(validateValue(structure, 'production')));
console.log('invalid:', JSON.stringify(validateValue(structure, 'staging')));
console.log('initial (first member):', JSON.stringify(createInitialValue(structure)));
console.log(
  'set root:',
  JSON.stringify(
    applyMutation(structure, 'development', { kind: 'set', path: [], value: 'production' }),
  ),
);
console.log(
  'rejected:',
  JSON.stringify(
    applyMutation(structure, 'development', { kind: 'set', path: [], value: 'staging' }),
  ),
);
