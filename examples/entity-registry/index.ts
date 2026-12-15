import {
  applyMutation,
  createInitialRegistryEntry,
  createInitialValue,
  validateValue,
} from '@ankhorage/structure';
import type { StructureDescriptor, StructureValue } from '@ankhorage/structure';

const structure = {
  kind: 'entity-registry',
  key: { kind: 'scalar', type: 'string' },
  identityField: 'id',
  value: {
    kind: 'object',
    fields: {
      id: { value: { kind: 'scalar', type: 'string' } },
      title: { value: { kind: 'scalar', type: 'string' } },
    },
  },
} as const satisfies StructureDescriptor;

const data: StructureValue = { home: { id: 'home', title: 'Home' } };

console.log('valid:', JSON.stringify(validateValue(structure, data)));
console.log(
  'invalid (identity differs from key):',
  JSON.stringify(validateValue(structure, { home: { id: 'other', title: 'Home' } })),
);
console.log('initial:', JSON.stringify(createInitialValue(structure)));
const entry = createInitialRegistryEntry(structure, 'about');
console.log('new entry (identity from key):', JSON.stringify(entry));
if (entry.ok) {
  console.log(
    'add entry:',
    JSON.stringify(
      applyMutation(structure, data, { kind: 'set', path: ['about'], value: entry.value }),
    ),
  );
}
console.log(
  'edit field:',
  JSON.stringify(
    applyMutation(structure, data, { kind: 'set', path: ['home', 'title'], value: 'Start' }),
  ),
);
console.log(
  'rejected (identity immutable):',
  JSON.stringify(
    applyMutation(structure, data, { kind: 'set', path: ['home', 'id'], value: 'start' }),
  ),
);
