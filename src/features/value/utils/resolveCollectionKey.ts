import { UNSAFE_STRUCTURE_KEYS } from '../../../constants/limits.js';
import type { StructureDescriptor } from '../../../types/descriptor.js';
import type { StructureDiagnostic, StructureReferenceResolver } from '../../../types/value.js';
import { dereferenceStructure } from '../../../utils/dereferenceStructure.js';

export type CollectionKeyResolution =
  | { readonly diagnostic: StructureDiagnostic; readonly ok: false }
  | { readonly ok: true; readonly isAllowed: (candidate: string) => boolean };

/*** Resolve string-key semantics shared by maps, registries and sets: open strings or finite string enums. */
export function resolveCollectionKey(
  key: StructureDescriptor,
  resolveReference: StructureReferenceResolver | undefined,
  path: readonly string[],
): CollectionKeyResolution {
  const resolved = dereferenceStructure(key, resolveReference, new Set(), path);
  if (!resolved.ok) return resolved;

  const { descriptor } = resolved;
  if (descriptor.kind === 'scalar' && descriptor.type === 'string') {
    return { ok: true, isAllowed: isSafeNonEmptyKey };
  }
  if (descriptor.kind === 'enum' && descriptor.values.every((value) => typeof value === 'string')) {
    const members = new Set<unknown>(descriptor.values);
    return {
      ok: true,
      isAllowed: (candidate) => isSafeNonEmptyKey(candidate) && members.has(candidate),
    };
  }
  return {
    ok: false,
    diagnostic: {
      code: 'unsupported-structure',
      message: 'Collection keys must be strings or string enums.',
      path,
    },
  };
}

/*** Accept only non-blank keys that cannot address the prototype chain. */
function isSafeNonEmptyKey(candidate: string): boolean {
  return candidate.trim().length > 0 && !UNSAFE_STRUCTURE_KEYS.has(candidate);
}
