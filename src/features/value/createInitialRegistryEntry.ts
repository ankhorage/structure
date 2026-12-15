import { isRecord } from '@ankhorage/utility/object';

import type { StructureDescriptor } from '../../types/descriptor.js';
import type { StructureOperationOptions, StructureValueResult } from '../../types/value.js';
import { dereferenceStructure } from '../../utils/dereferenceStructure.js';

import { createInitialValue } from './createInitialValue.js';
import { resolveCollectionKey } from './utils/resolveCollectionKey.js';
import { validateValue } from './validateValue.js';

/*** Create a new registry entity whose declared identity field is materialized from its stable record key. */
export function createInitialRegistryEntry(
  registry: StructureDescriptor,
  key: string,
  options: StructureOperationOptions = {},
): StructureValueResult {
  const resolved = dereferenceStructure(registry, options.resolveReference, new Set(), []);
  if (!resolved.ok) return resolved;
  if (resolved.descriptor.kind !== 'entity-registry') {
    return fail('Structure is not an entity-registry.');
  }

  const { descriptor } = resolved;
  const allowed = resolveCollectionKey(descriptor.key, options.resolveReference, []);
  if (!allowed.ok) return allowed;
  if (!allowed.isAllowed(key)) return fail(`Registry key "${key}" is not allowed.`, [key]);

  const initial = createInitialValue(descriptor.value, options);
  if (!initial.ok || descriptor.identityField === undefined) return initial;
  if (!isRecord(initial.value)) return fail('Registry entity must be an object.', [key]);

  const entry = { ...initial.value, [descriptor.identityField]: key };
  const validation = validateValue(descriptor.value, entry, options);
  return validation.ok
    ? { ok: true, value: entry }
    : { ok: false, diagnostic: { ...validation.diagnostics[0], path: [key] } };
}

/*** Build one unsupported-structure failure. */
function fail(message: string, path: readonly string[] = []): StructureValueResult {
  return { ok: false, diagnostic: { code: 'unsupported-structure', message, path } };
}
