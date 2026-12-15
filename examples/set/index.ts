import { applyMutation, createInitialValue, validateValue } from '@ankhorage/structure';
import type { StructureDescriptor, StructureValue } from '@ankhorage/structure';

const structure = {
  kind: 'set',
  member: { kind: 'enum', values: ['camera', 'microphone', 'location'] },
} as const satisfies StructureDescriptor;

// A set is serialized as `{ member: true }`; uniqueness is inherent.
const data: StructureValue = { camera: true };

console.log('valid:', JSON.stringify(validateValue(structure, data)));
console.log('invalid:', JSON.stringify(validateValue(structure, { camera: false, usb: true })));
console.log('initial:', JSON.stringify(createInitialValue(structure)));
console.log(
  'add member:',
  JSON.stringify(
    applyMutation(structure, data, { kind: 'set', path: ['microphone'], value: true }),
  ),
);
console.log(
  'remove member:',
  JSON.stringify(applyMutation(structure, data, { kind: 'unset', path: ['camera'] })),
);
console.log(
  'rejected member:',
  JSON.stringify(applyMutation(structure, data, { kind: 'set', path: ['usb'], value: true })),
);
