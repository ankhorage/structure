import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor } from '@ankhorage/structure';

const structure = { kind: 'scalar', type: 'number' } as const satisfies StructureDescriptor;

console.log('valid:', JSON.stringify(validateValue(structure, 1.5)));
console.log(
  'invalid (not finite):',
  JSON.stringify(validateValue(structure, Number.POSITIVE_INFINITY)),
);
console.log('initial:', JSON.stringify(createInitialValue(structure)));
console.log(
  'set root:',
  JSON.stringify(applyMutation(structure, 1, { kind: 'set', path: [], value: 2.25 })),
);
