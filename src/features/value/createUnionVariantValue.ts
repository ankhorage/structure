import { isDeepEqual, isRecord, readOwnProperty } from '@ankhorage/utility/object';

import type {
  StructureDescriptor,
  StructureLiteralValue,
  StructureObjectField,
} from '../../types/descriptor.js';
import type {
  StructureOperationOptions,
  StructureValue,
  StructureValueResult,
} from '../../types/value.js';
import { dereferenceStructure } from '../../utils/dereferenceStructure.js';

import { createInitialValue } from './createInitialValue.js';
import { resolveDiscriminatedUnion } from './utils/resolveDiscriminatedUnion.js';
import { validateValue } from './validateValue.js';

/*** Switch a discriminated union to another variant, carrying over only fields with identical structure. */
export function createUnionVariantValue(
  union: StructureDescriptor,
  variant: StructureLiteralValue,
  current: StructureValue | undefined,
  options: StructureOperationOptions = {},
): StructureValueResult {
  const resolved = dereferenceStructure(union, options.resolveReference, new Set(), []);
  if (!resolved.ok) return resolved;
  if (resolved.descriptor.kind !== 'union') return unsupported('Structure is not a union.');

  const variants = resolveDiscriminatedUnion(resolved.descriptor, options.resolveReference, []);
  if (!variants.ok) return variants;
  const target = variants.variants.find((candidate) => candidate.literal === variant);
  if (!target) return unsupported(`Union has no variant "${String(variant)}".`);

  const initial = createInitialValue(target.descriptor, options);
  if (!initial.ok || !isRecord(initial.value) || !isRecord(current)) return initial;

  const currentVariant = variants.variants.find(
    (candidate) => candidate.literal === readOwnProperty<unknown>(current, variants.discriminator),
  );
  if (!currentVariant) return initial;

  const carried = Object.entries(target.descriptor.fields).flatMap(([name, field]) => {
    const previous = readOwnProperty<StructureObjectField>(currentVariant.descriptor.fields, name);
    const kept = readOwnProperty<StructureValue>(current, name);
    return name !== variants.discriminator &&
      previous !== undefined &&
      kept !== undefined &&
      isDeepEqual(previous, field) &&
      validateValue(field.value, kept, options).ok
      ? [[name, kept] as const]
      : [];
  });
  const value = { ...initial.value, ...Object.fromEntries(carried) };

  const validation = validateValue(target.descriptor, value, options);
  return validation.ok ? { ok: true, value } : { ok: false, diagnostic: validation.diagnostics[0] };
}

/*** Build one unsupported-structure failure. */
function unsupported(message: string): StructureValueResult {
  return { ok: false, diagnostic: { code: 'unsupported-structure', message, path: [] } };
}
