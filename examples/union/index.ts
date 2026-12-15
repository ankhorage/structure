import {
  applyMutation,
  createInitialValue,
  createUnionVariantValue,
  validateValue,
} from '@ankhorage/structure';
import type { StructureDescriptor, StructureValue } from '@ankhorage/structure';

// Discriminated: each variant is an object with one required literal discriminator.
const discriminated = {
  kind: 'union',
  discriminator: 'kind',
  variants: [
    {
      kind: 'object',
      fields: {
        kind: { value: { kind: 'enum', values: ['literal'] } },
        value: { value: { kind: 'scalar', type: 'string' } },
      },
    },
    {
      kind: 'object',
      fields: {
        kind: { value: { kind: 'enum', values: ['state'] } },
        path: { value: { kind: 'scalar', type: 'string' } },
        value: { value: { kind: 'scalar', type: 'string' } },
      },
    },
  ],
} as const satisfies StructureDescriptor;

// Non-discriminated: a value is valid when it matches one of the variants.
const open = {
  kind: 'union',
  variants: [
    { kind: 'scalar', type: 'string' },
    { kind: 'scalar', type: 'null' },
  ],
} as const satisfies StructureDescriptor;

const data: StructureValue = { kind: 'literal', value: 'hello' };

console.log('discriminated valid:', JSON.stringify(validateValue(discriminated, data)));
console.log(
  'discriminated invalid:',
  JSON.stringify(validateValue(discriminated, { kind: 'other' })),
);
console.log(
  'discriminated initial (first variant):',
  JSON.stringify(createInitialValue(discriminated)),
);
console.log(
  'edit active variant:',
  JSON.stringify(
    applyMutation(discriminated, data, { kind: 'set', path: ['value'], value: 'bye' }),
  ),
);
console.log(
  'rejected (not in active variant):',
  JSON.stringify(applyMutation(discriminated, data, { kind: 'set', path: ['path'], value: 'a.b' })),
);
console.log(
  'switch variant (shared field kept):',
  JSON.stringify(createUnionVariantValue(discriminated, 'state', data)),
);
console.log('open valid null:', JSON.stringify(validateValue(open, null)));
console.log('open invalid:', JSON.stringify(validateValue(open, 5)));
console.log('open initial (first variant):', JSON.stringify(createInitialValue(open)));
