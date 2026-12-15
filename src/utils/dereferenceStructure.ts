import type { StructureDescriptor } from '../types/descriptor.js';
import type { StructureDiagnostic, StructureReferenceResolver } from '../types/value.js';

export type DereferenceResult =
  | {
      /** Reference keys followed at the current value node; guards non-consuming cycles. */
      readonly active: ReadonlySet<string>;
      readonly descriptor: Exclude<StructureDescriptor, { readonly kind: 'ref' }>;
      readonly ok: true;
    }
  | { readonly diagnostic: StructureDiagnostic; readonly ok: false };

/*** Follow a reference chain to its first non-reference descriptor, failing closed on unknown owners and cycles. */
export function dereferenceStructure(
  descriptor: StructureDescriptor,
  resolveReference: StructureReferenceResolver | undefined,
  active: ReadonlySet<string>,
  path: readonly string[],
): DereferenceResult {
  if (descriptor.kind !== 'ref') return { ok: true, descriptor, active };

  const key = `${descriptor.packageName ?? ''}#${descriptor.id}`;
  if (active.has(key)) {
    return fail(
      path,
      'cyclic-reference',
      `Reference "${key}" resolves to itself without consuming a value.`,
    );
  }
  const next = resolveReference?.(descriptor);
  if (next === undefined) {
    return fail(path, 'unresolved-reference', `Reference "${key}" cannot be resolved.`);
  }
  return dereferenceStructure(next, resolveReference, new Set([...active, key]), path);
}

/*** Build one dereference failure. */
function fail(
  path: readonly string[],
  code: 'cyclic-reference' | 'unresolved-reference',
  message: string,
): DereferenceResult {
  return { ok: false, diagnostic: { code, message, path } };
}
