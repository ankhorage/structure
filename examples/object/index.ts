import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor, StructureValue } from '@ankhorage/structure';

const structure = {
  kind: 'object',
  fields: {
    name: { value: { kind: 'scalar', type: 'string' } },
    active: { value: { kind: 'scalar', type: 'boolean' } },
    nickname: { value: { kind: 'scalar', type: 'string' }, optional: true },
    environment: { value: { kind: 'enum', values: ['development', 'production'] } },
  },
} as const satisfies StructureDescriptor;

const data: StructureValue = { name: 'My App', active: true, environment: 'production' };

console.log('valid (optional field absent):', JSON.stringify(validateValue(structure, data)));
console.log('invalid:', JSON.stringify(validateValue(structure, { name: 'x', extra: 1 })));
console.log('initial (required fields only):', JSON.stringify(createInitialValue(structure)));

const updated = applyMutation(structure, data, { kind: 'set', path: ['active'], value: false });
console.log('set active:', JSON.stringify(updated));
console.log('input untouched:', JSON.stringify(data));
console.log(
  'unset required:',
  JSON.stringify(applyMutation(structure, data, { kind: 'unset', path: ['name'] })),
);
// An absent optional field is not null: an optional string field does not accept null.
console.log(
  'set optional to null:',
  JSON.stringify(applyMutation(structure, data, { kind: 'set', path: ['nickname'], value: null })),
);
