import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor } from '@ankhorage/structure';

const structure = { kind: 'scalar', type: 'null' } as const satisfies StructureDescriptor;

console.log('valid:', JSON.stringify(validateValue(structure, null)));
// `undefined` is "missing", which is not the same as `null`.
console.log('invalid (missing):', JSON.stringify(validateValue(structure, undefined)));
console.log('initial:', JSON.stringify(createInitialValue(structure)));
console.log(
  'rejected:',
  JSON.stringify(applyMutation(structure, null, { kind: 'set', path: [], value: 0 })),
);
