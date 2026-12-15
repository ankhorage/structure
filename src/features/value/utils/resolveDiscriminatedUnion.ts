import { readOwnProperty } from '@ankhorage/utility/object';

import type {
  StructureLiteralValue,
  StructureObjectDescriptor,
  StructureObjectField,
  StructureUnionDescriptor,
} from '../../../types/descriptor.js';
import type { StructureDiagnostic, StructureReferenceResolver } from '../../../types/value.js';
import { dereferenceStructure } from '../../../utils/dereferenceStructure.js';

interface DiscriminatedVariant {
  readonly descriptor: StructureObjectDescriptor;
  readonly literal: StructureLiteralValue;
}

export type DiscriminatedUnionResolution =
  | { readonly diagnostic: StructureDiagnostic; readonly ok: false }
  | {
      readonly discriminator: string;
      readonly ok: true;
      readonly variants: readonly DiscriminatedVariant[];
    };

/*** Resolve a union whose object variants each carry one required literal discriminator, without guessing. */
export function resolveDiscriminatedUnion(
  union: StructureUnionDescriptor,
  resolveReference: StructureReferenceResolver | undefined,
  path: readonly string[],
): DiscriminatedUnionResolution {
  const { discriminator } = union;
  if (discriminator === undefined) {
    return unsupported(path, 'Union has no explicit discriminator.');
  }

  const resolved = union.variants.map((variant) =>
    resolveVariant(variant, discriminator, resolveReference, path),
  );
  const failure = resolved.find((entry) => !('literal' in entry));
  if (failure && !('literal' in failure)) return failure;

  const variants = resolved.filter((entry): entry is DiscriminatedVariant => 'literal' in entry);
  const identities = variants.map((variant) => literalIdentity(variant.literal));
  if (new Set(identities).size !== identities.length) {
    return unsupported(path, `Union discriminator "${discriminator}" values must be unique.`);
  }
  return { ok: true, discriminator, variants };
}

/*** Resolve one variant to an object descriptor and its single discriminator literal. */
function resolveVariant(
  variant: StructureUnionDescriptor['variants'][number],
  discriminator: string,
  resolveReference: StructureReferenceResolver | undefined,
  path: readonly string[],
): DiscriminatedVariant | { readonly diagnostic: StructureDiagnostic; readonly ok: false } {
  const object = dereferenceStructure(variant, resolveReference, new Set(), path);
  if (!object.ok) return object;
  if (object.descriptor.kind !== 'object') {
    return unsupported(path, 'Discriminated union variants must be objects.');
  }

  const field = readOwnProperty<StructureObjectField>(object.descriptor.fields, discriminator);
  if (!field || field.optional === true) {
    return unsupported(path, `Union variant must require discriminator "${discriminator}".`);
  }
  const literal = dereferenceStructure(field.value, resolveReference, new Set(), path);
  if (!literal.ok) return literal;
  if (literal.descriptor.kind !== 'enum' || literal.descriptor.values.length !== 1) {
    return unsupported(path, `Union discriminator "${discriminator}" must be one literal.`);
  }
  const [value] = literal.descriptor.values;
  return { literal: value, descriptor: object.descriptor };
}

/*** Distinguish equal string forms of different literal types. */
function literalIdentity(value: StructureLiteralValue): string {
  return `${typeof value}:${JSON.stringify(value)}`;
}

/*** Build a fail-closed unsupported-union diagnostic. */
function unsupported(
  path: readonly string[],
  message: string,
): { readonly diagnostic: StructureDiagnostic; readonly ok: false } {
  return { ok: false, diagnostic: { code: 'unsupported-structure', message, path } };
}
