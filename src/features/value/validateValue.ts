import { isRecord, readOwnProperty } from '@ankhorage/utility/object';

import { MAX_STRUCTURE_DEPTH } from '../../constants/limits.js';
import type { StructureDescriptor } from '../../types/descriptor.js';
import type {
  StructureDiagnostic,
  StructureOperationOptions,
  StructureReferenceResolver,
  StructureValidationResult,
} from '../../types/value.js';
import { dereferenceStructure } from '../../utils/dereferenceStructure.js';

import { resolveCollectionKey } from './utils/resolveCollectionKey.js';
import { resolveDiscriminatedUnion } from './utils/resolveDiscriminatedUnion.js';

interface ValidationState {
  readonly active: ReadonlySet<string>;
  readonly depth: number;
  readonly resolveReference: StructureReferenceResolver | undefined;
}

type Descriptor<K extends StructureDescriptor['kind']> = Extract<
  StructureDescriptor,
  { readonly kind: K }
>;

/*** Validate a runtime value against a structure and report every violation with its value path. */
export function validateValue(
  structure: StructureDescriptor,
  value: unknown,
  options: StructureOperationOptions = {},
): StructureValidationResult {
  const diagnostics = collect(structure, value, [], {
    active: new Set(),
    depth: 0,
    resolveReference: options.resolveReference,
  });
  return diagnostics.length === 0 ? { ok: true } : { ok: false, diagnostics };
}

/*** Dispatch one value check by dereferenced structural kind. */
function collect(
  structure: StructureDescriptor,
  value: unknown,
  path: readonly string[],
  state: ValidationState,
): readonly StructureDiagnostic[] {
  if (state.depth > MAX_STRUCTURE_DEPTH) {
    return [
      diagnostic('limit-exceeded', `Value nesting exceeds ${MAX_STRUCTURE_DEPTH} levels.`, path),
    ];
  }
  // `undefined` is not a serializable value; absence is expressed only by a missing own property.
  if (value === undefined) {
    return [diagnostic('invalid-value', 'Value must not be undefined.', path)];
  }
  const resolved = dereferenceStructure(structure, state.resolveReference, state.active, path);
  if (!resolved.ok) return [resolved.diagnostic];

  const next = { ...state, active: resolved.active };
  const { descriptor } = resolved;
  switch (descriptor.kind) {
    case 'scalar':
      return collectScalar(descriptor, value, path);
    case 'constrained-string':
      return collectConstrainedString(descriptor.segments, value, path);
    case 'opaque':
      return isOpaqueValue(value, new Set()) && (descriptor.type !== 'object' || isRecord(value))
        ? []
        : [diagnostic('invalid-value', 'Expected a serializable opaque value.', path)];
    case 'enum':
      return descriptor.values.some((member) => member === value)
        ? []
        : [diagnostic('invalid-value', 'Value is not a member of the enum.', path)];
    case 'object':
      return collectObject(descriptor, value, path, next);
    case 'ordered-list':
      return collectList(descriptor, value, path, next);
    case 'set':
      return collectSet(descriptor, value, path, next);
    case 'value-map':
    case 'entity-registry':
      return collectKeyed(descriptor, value, path, next);
    case 'union':
      return collectUnion(descriptor, value, path, next);
  }
}

/** Validate a template string by requiring every static segment in declaration order. */
function collectConstrainedString(
  segments: readonly string[],
  value: unknown,
  path: readonly string[],
): readonly StructureDiagnostic[] {
  return typeof value === 'string' && matchesConstrainedString(value, segments)
    ? []
    : [
        diagnostic(
          'invalid-value',
          'Value does not satisfy the constrained string template.',
          path,
        ),
      ];
}

/** Match static template segments without interpreting them as a regular expression. */
function matchesConstrainedString(value: string, segments: readonly string[]): boolean {
  const [first, ...remaining] = segments;
  if (!value.startsWith(first)) return false;
  const final = remaining.at(-1);
  if (final === undefined || !value.endsWith(final)) return false;

  const intermediate = remaining.slice(0, -1);
  const consumed = intermediate.reduce<number | undefined>((position, segment) => {
    if (position === undefined) return undefined;
    const next = value.indexOf(segment, position);
    return next < 0 ? undefined : next + segment.length;
  }, first.length);
  return consumed !== undefined && value.length - final.length >= consumed;
}

/** Verify that an opaque value is JSON-safe without assigning structure to its contents. */
function isOpaqueValue(value: unknown, ancestors: ReadonlySet<object>): boolean {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) {
    if (ancestors.has(value) || Object.keys(value).length !== value.length) return false;
    const next = new Set(ancestors);
    next.add(value);
    return value.every((entry) => isOpaqueValue(entry, next));
  }
  if (!isRecord(value) || ancestors.has(value)) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return false;
  const next = new Set(ancestors);
  next.add(value);
  return Object.values(value).every((entry) => isOpaqueValue(entry, next));
}

/*** Validate JSON-safe scalar types; numbers must be finite and integers must be safe integers. */
function collectScalar(
  descriptor: Descriptor<'scalar'>,
  value: unknown,
  path: readonly string[],
): readonly StructureDiagnostic[] {
  const valid = {
    boolean: typeof value === 'boolean',
    integer: typeof value === 'number' && Number.isSafeInteger(value),
    null: value === null,
    number: typeof value === 'number' && Number.isFinite(value),
    string: typeof value === 'string',
  }[descriptor.type];
  return valid ? [] : [diagnostic('invalid-value', `Expected ${descriptor.type}.`, path)];
}

/*** Validate a fixed-field object: required fields, optional absence, and no unknown fields. */
function collectObject(
  descriptor: Descriptor<'object'>,
  value: unknown,
  path: readonly string[],
  state: ValidationState,
): readonly StructureDiagnostic[] {
  if (!isRecord(value)) return [diagnostic('invalid-value', 'Expected object.', path)];

  const unknownKeys = Object.keys(value)
    .filter((key) => !Object.hasOwn(descriptor.fields, key))
    .map((key) => diagnostic('invalid-value', `Unknown field "${key}".`, [...path, key]));
  const fieldResults = Object.entries(descriptor.fields).flatMap(([name, field]) => {
    if (!Object.hasOwn(value, name)) {
      return field.optional === true
        ? []
        : [diagnostic('invalid-value', `Missing required field "${name}".`, [...path, name])];
    }
    return collect(
      field.value,
      readOwnProperty<unknown>(value, name),
      [...path, name],
      child(state),
    );
  });
  return [...unknownKeys, ...fieldResults];
}

/*** Validate an ordered list; order and duplicates are significant and preserved. */
function collectList(
  descriptor: Descriptor<'ordered-list'>,
  value: unknown,
  path: readonly string[],
  state: ValidationState,
): readonly StructureDiagnostic[] {
  if (!Array.isArray(value)) return [diagnostic('invalid-value', 'Expected array.', path)];
  // `Array.from` visits holes of sparse arrays as `undefined`, so they are reported instead of skipped.
  return Array.from(value as readonly unknown[]).flatMap((item, index) =>
    collect(descriptor.item, item, [...path, String(index)], child(state)),
  );
}

/*** Validate the canonical `{ member: true }` set representation. */
function collectSet(
  descriptor: Descriptor<'set'>,
  value: unknown,
  path: readonly string[],
  state: ValidationState,
): readonly StructureDiagnostic[] {
  if (!isRecord(value)) return [diagnostic('invalid-value', 'Expected set object.', path)];
  const key = resolveCollectionKey(descriptor.member, state.resolveReference, path);
  if (!key.ok) return [key.diagnostic];

  return Object.entries(value).flatMap(([member, present]) => [
    ...(key.isAllowed(member)
      ? []
      : [diagnostic('invalid-value', `Set member "${member}" is not allowed.`, [...path, member])]),
    ...(present === true
      ? []
      : [diagnostic('invalid-value', 'Set members must be marked true.', [...path, member])]),
  ]);
}

/*** Validate keyed collections; registries additionally bind each entity's identity field to its key. */
function collectKeyed(
  descriptor: Descriptor<'entity-registry' | 'value-map'>,
  value: unknown,
  path: readonly string[],
  state: ValidationState,
): readonly StructureDiagnostic[] {
  if (!isRecord(value)) return [diagnostic('invalid-value', 'Expected keyed object.', path)];
  const key = resolveCollectionKey(descriptor.key, state.resolveReference, path);
  if (!key.ok) return [key.diagnostic];

  const identityField =
    descriptor.kind === 'entity-registry' ? descriptor.identityField : undefined;
  return Object.entries(value).flatMap(([entryKey, entry]) => {
    const entryPath = [...path, entryKey];
    const keyDiagnostics = key.isAllowed(entryKey)
      ? []
      : [diagnostic('invalid-value', `Key "${entryKey}" is not allowed.`, entryPath)];
    const identityDiagnostics =
      identityField === undefined ? [] : collectIdentity(identityField, entryKey, entry, entryPath);
    return [
      ...keyDiagnostics,
      ...identityDiagnostics,
      ...collect(descriptor.value, entry, entryPath, child(state)),
    ];
  });
}

/*** Require a registry entity to carry its record key in the declared identity field. */
function collectIdentity(
  identityField: string,
  key: string,
  entry: unknown,
  path: readonly string[],
): readonly StructureDiagnostic[] {
  if (!isRecord(entry) || readOwnProperty<unknown>(entry, identityField) !== key) {
    return [
      diagnostic('invalid-value', `Identity field "${identityField}" must equal the key.`, [
        ...path,
        identityField,
      ]),
    ];
  }
  return [];
}

/*** Validate a union by explicit discriminator, or by exhaustive variant matching when none is declared. */
function collectUnion(
  descriptor: Descriptor<'union'>,
  value: unknown,
  path: readonly string[],
  state: ValidationState,
): readonly StructureDiagnostic[] {
  if (descriptor.discriminator === undefined) {
    const matches = descriptor.variants.some(
      (variant) => collect(variant, value, path, state).length === 0,
    );
    return matches
      ? []
      : [diagnostic('invalid-value', 'Value matches none of the union variants.', path)];
  }

  const union = resolveDiscriminatedUnion(descriptor, state.resolveReference, path);
  if (!union.ok) return [union.diagnostic];
  if (!isRecord(value)) return [diagnostic('invalid-value', 'Expected object.', path)];

  const selected = union.variants.find(
    (variant) => variant.literal === readOwnProperty<unknown>(value, union.discriminator),
  );
  return selected
    ? collect(selected.descriptor, value, path, state)
    : [
        diagnostic('invalid-value', `Unknown union discriminator "${union.discriminator}".`, [
          ...path,
          union.discriminator,
        ]),
      ];
}

/*** Create the state for a child value, which consumes one nesting level and resets reference tracking. */
function child(state: ValidationState): ValidationState {
  return { ...state, active: new Set(), depth: state.depth + 1 };
}

/*** Create one diagnostic. */
function diagnostic(
  code: StructureDiagnostic['code'],
  message: string,
  path: readonly string[],
): StructureDiagnostic {
  return { code, message, path };
}
