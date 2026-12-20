import { MAX_STRUCTURE_DEPTH } from '../../constants/limits.js';
import type { StructureDescriptor } from '../../types/descriptor.js';
import type {
  StructureOperationOptions,
  StructureReferenceResolver,
  StructureValue,
  StructureValueResult,
} from '../../types/value.js';
import { dereferenceStructure } from '../../utils/dereferenceStructure.js';

import { resolveDiscriminatedUnion } from './utils/resolveDiscriminatedUnion.js';
import { validateValue } from './validateValue.js';

interface InitialState {
  readonly active: ReadonlySet<string>;
  readonly depth: number;
  readonly resolveReference: StructureReferenceResolver | undefined;
}

/*** Create the deterministic minimal valid value: required fields only, empty collections, first enum/union member. Never succeeds with a value that the structure itself rejects. */
export function createInitialValue(
  structure: StructureDescriptor,
  options: StructureOperationOptions = {},
): StructureValueResult {
  const built = build(structure, [], {
    active: new Set(),
    depth: 0,
    resolveReference: options.resolveReference,
  });
  if (!built.ok) return built;

  // Empty collections are only valid when their key structure resolves, which only validation checks.
  const validation = validateValue(structure, built.value, options);
  return validation.ok ? built : { ok: false, diagnostic: validation.diagnostics[0] };
}

/*** Build the initial value for one structure node. */
function build(
  structure: StructureDescriptor,
  path: readonly string[],
  state: InitialState,
): StructureValueResult {
  if (state.depth > MAX_STRUCTURE_DEPTH) {
    return fail(
      path,
      'limit-exceeded',
      `Initial value nesting exceeds ${MAX_STRUCTURE_DEPTH} levels.`,
    );
  }
  const resolved = dereferenceStructure(structure, state.resolveReference, state.active, path);
  if (!resolved.ok) return resolved;

  const { descriptor } = resolved;
  switch (descriptor.kind) {
    case 'scalar':
      return ok(initialScalar(descriptor.type));
    case 'constrained-string':
      return ok(descriptor.segments.join(''));
    case 'opaque':
      return fail(
        path,
        'unsupported-structure',
        'Opaque values have no determinate initial value.',
      );
    case 'enum':
      return descriptor.values.length > 0
        ? ok(descriptor.values[0])
        : fail(path, 'unsupported-structure', 'Enum has no members.');
    case 'ordered-list':
      return ok([]);
    case 'set':
    case 'value-map':
    case 'entity-registry':
      return ok({});
    case 'object':
      return buildObject(descriptor, path, { ...state, active: resolved.active });
    case 'union':
      return buildUnion(descriptor, path, { ...state, active: resolved.active });
  }
}

/*** Create the zero value of a scalar type. */
function initialScalar(type: 'boolean' | 'integer' | 'null' | 'number' | 'string'): StructureValue {
  if (type === 'boolean') return false;
  if (type === 'null') return null;
  if (type === 'string') return '';
  return 0;
}

/*** Build required fields recursively and leave optional fields absent. */
function buildObject(
  descriptor: Extract<StructureDescriptor, { readonly kind: 'object' }>,
  path: readonly string[],
  state: InitialState,
): StructureValueResult {
  const required = Object.entries(descriptor.fields).filter(([, field]) => field.optional !== true);
  const entries: [string, StructureValue][] = [];
  for (const [name, field] of required) {
    const built = build(field.value, [...path, name], {
      ...state,
      active: new Set(),
      depth: state.depth + 1,
    });
    if (!built.ok) return built;
    entries.push([name, built.value]);
  }
  return ok(Object.fromEntries(entries));
}

/*** Choose the first declared variant; discriminated variants must be structurally sound first. */
function buildUnion(
  descriptor: Extract<StructureDescriptor, { readonly kind: 'union' }>,
  path: readonly string[],
  state: InitialState,
): StructureValueResult {
  if (descriptor.discriminator !== undefined) {
    const resolved = resolveDiscriminatedUnion(descriptor, state.resolveReference, path);
    if (!resolved.ok) return resolved;
  }
  const first = descriptor.variants.at(0);
  return first
    ? build(first, path, state)
    : fail(path, 'unsupported-structure', 'Union has no variants.');
}

/*** Wrap a successful value. */
function ok(value: StructureValue): StructureValueResult {
  return { ok: true, value };
}

/*** Wrap a failure diagnostic. */
function fail(
  path: readonly string[],
  code: 'limit-exceeded' | 'unsupported-structure',
  message: string,
): StructureValueResult {
  return { ok: false, diagnostic: { code, message, path } };
}
