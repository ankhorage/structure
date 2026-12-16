import { isDeepEqual, isRecord, readOwnProperty } from '@ankhorage/utility/object';

import { UNSAFE_STRUCTURE_KEYS } from '../../constants/limits.js';
import type { StructureDescriptor, StructureObjectField } from '../../types/descriptor.js';
import type {
  StructureMutation,
  StructureOperationOptions,
  StructureReferenceResolver,
  StructureValue,
  StructureValueResult,
} from '../../types/value.js';
import { dereferenceStructure } from '../../utils/dereferenceStructure.js';

import { resolveCollectionKey } from './utils/resolveCollectionKey.js';
import { resolveDiscriminatedUnion } from './utils/resolveDiscriminatedUnion.js';
import { validateValue } from './validateValue.js';

interface EditContext {
  readonly mutation: StructureMutation;
  readonly resolveReference: StructureReferenceResolver | undefined;
}

type EditResult =
  | { readonly message: string; readonly ok: false }
  | { readonly ok: true; readonly value: StructureValue | undefined };

/*** Apply one path-safe mutation immutably, then require the whole result to be valid for the structure. */
export function applyMutation(
  structure: StructureDescriptor,
  current: StructureValue | undefined,
  mutation: StructureMutation,
  options: StructureOperationOptions = {},
): StructureValueResult {
  const unsafe = mutation.path.find(
    (segment) => segment.trim().length === 0 || UNSAFE_STRUCTURE_KEYS.has(segment),
  );
  if (unsafe !== undefined) return reject(mutation, `Path segment "${unsafe}" is not allowed.`);

  const context: EditContext = { mutation, resolveReference: options.resolveReference };
  const edited =
    mutation.path.length === 0 && mutation.kind === 'set'
      ? { ok: true as const, value: mutation.value }
      : edit(structure, current, mutation.path, context, []);
  if (!edited.ok) return reject(mutation, edited.message);
  if (edited.value === undefined) return reject(mutation, 'Mutation would remove the root value.');

  const validation = validateValue(structure, edited.value, options);
  if (validation.ok) return { ok: true, value: edited.value };
  const [first] = validation.diagnostics;
  return {
    ok: false,
    diagnostic: {
      code: 'mutation-rejected',
      message: `Mutation result is invalid: ${first.message}`,
      path: first.path,
    },
  };
}

/*** Rebuild the value along the remaining path, sharing every untouched branch with the input. */
function edit(
  structure: StructureDescriptor,
  value: StructureValue | undefined,
  path: readonly string[],
  context: EditContext,
  at: readonly string[],
): EditResult {
  const resolved = dereferenceStructure(structure, context.resolveReference, new Set(), at);
  if (!resolved.ok) return { ok: false, message: resolved.diagnostic.message };
  const { descriptor } = resolved;

  if (path.length === 0) return editLeaf(descriptor, value, context);
  switch (descriptor.kind) {
    case 'object':
      return editRecordEntry(
        descriptor,
        value,
        path,
        context,
        at,
        (name) => readOwnProperty<StructureObjectField>(descriptor.fields, name)?.value,
      );
    case 'value-map':
    case 'entity-registry':
      return editKeyedEntry(descriptor, value, path, context, at);
    case 'ordered-list':
      return editListItem(descriptor, value, path, context, at);
    case 'set':
      return editSetMember(descriptor, value, path, context);
    case 'union':
      return editUnionVariant(descriptor, value, path, context, at);
    default:
      return { ok: false, message: 'Path continues through a non-container value.' };
  }
}

/*** Apply the mutation operation to the addressed node. */
function editLeaf(
  descriptor: Exclude<StructureDescriptor, { readonly kind: 'ref' }>,
  value: StructureValue | undefined,
  context: EditContext,
): EditResult {
  const { mutation } = context;
  if (mutation.kind === 'set') return { ok: true, value: mutation.value };
  if (mutation.kind === 'unset') return { ok: true, value: undefined };

  if (mutation.kind === 'move-ordered-list-item') {
    if (descriptor.kind !== 'ordered-list') {
      return { ok: false, message: 'Ordered-list move requires an ordered-list target.' };
    }
    return moveOrderedListItem(value, mutation);
  }

  if (descriptor.kind !== 'value-map') {
    return { ok: false, message: 'Key rename requires a value-map target.' };
  }
  if (!isRecord(value)) return { ok: false, message: 'Value-map to rename in does not exist.' };
  const key = resolveCollectionKey(descriptor.key, context.resolveReference, mutation.path);
  if (!key.ok) return { ok: false, message: key.diagnostic.message };
  if (!key.isAllowed(mutation.toKey)) {
    return { ok: false, message: `Value-map key "${mutation.toKey}" is not allowed.` };
  }
  return renameKey(value, mutation.fromKey, mutation.toKey);
}

/*** Move one current ordered-list item after checking the required structural snapshot precondition. */
function moveOrderedListItem(
  value: StructureValue | undefined,
  mutation: Extract<StructureMutation, { readonly kind: 'move-ordered-list-item' }>,
): EditResult {
  if (!Array.isArray(value)) return { ok: false, message: 'Ordered list does not exist.' };
  const items = value as readonly StructureValue[];
  if (!isDeepEqual(items, mutation.expectedList)) {
    return { ok: false, message: 'Ordered list has changed since the expected snapshot.' };
  }
  if (
    !Number.isInteger(mutation.sourceIndex) ||
    !Number.isInteger(mutation.destinationIndex) ||
    mutation.sourceIndex < 0 ||
    mutation.destinationIndex < 0 ||
    mutation.sourceIndex >= items.length ||
    mutation.destinationIndex >= items.length
  ) {
    return { ok: false, message: 'Ordered-list move indices are out of range.' };
  }
  if (mutation.sourceIndex === mutation.destinationIndex) return { ok: true, value: items };

  const moved = items[mutation.sourceIndex];
  const remaining = [
    ...items.slice(0, mutation.sourceIndex),
    ...items.slice(mutation.sourceIndex + 1),
  ];
  return {
    ok: true,
    value: [
      ...remaining.slice(0, mutation.destinationIndex),
      moved,
      ...remaining.slice(mutation.destinationIndex),
    ],
  };
}

/*** Rename one entry atomically, keeping its position and rejecting missing sources and duplicate targets. */
function renameKey(
  record: Readonly<Record<string, StructureValue>>,
  fromKey: string,
  toKey: string,
): EditResult {
  if (!Object.hasOwn(record, fromKey)) {
    return { ok: false, message: `Value-map key "${fromKey}" does not exist.` };
  }
  if (fromKey === toKey) return { ok: true, value: record };
  if (Object.hasOwn(record, toKey)) {
    return { ok: false, message: `Value-map key "${toKey}" already exists.` };
  }
  return {
    ok: true,
    value: Object.fromEntries(
      Object.entries(record).map(([key, entry]) => [key === fromKey ? toKey : key, entry]),
    ),
  };
}

/*** Descend into one declared record entry, materializing a missing record only for `set`. */
function editRecordEntry(
  descriptor: { readonly kind: string },
  value: StructureValue | undefined,
  path: readonly string[],
  context: EditContext,
  at: readonly string[],
  childStructure: (segment: string) => StructureDescriptor | undefined,
): EditResult {
  const [segment, ...rest] = path;
  const child = childStructure(segment);
  if (!child)
    return { ok: false, message: `Path segment "${segment}" is not part of the structure.` };

  const base = baseRecord(value, context);
  if (!base.ok) return base;
  const nested = edit(child, readOwnProperty<StructureValue>(base.record, segment), rest, context, [
    ...at,
    segment,
  ]);
  if (!nested.ok) return nested;
  return { ok: true, value: replaceEntry(base.record, segment, nested.value) };
}

/*** Descend into a value-map or entity-registry entry; registry identity fields are immutable. */
function editKeyedEntry(
  descriptor: Extract<StructureDescriptor, { readonly kind: 'entity-registry' | 'value-map' }>,
  value: StructureValue | undefined,
  path: readonly string[],
  context: EditContext,
  at: readonly string[],
): EditResult {
  const key = resolveCollectionKey(descriptor.key, context.resolveReference, at);
  if (!key.ok) return { ok: false, message: key.diagnostic.message };
  if (
    descriptor.kind === 'entity-registry' &&
    descriptor.identityField !== undefined &&
    path.at(1) === descriptor.identityField
  ) {
    return { ok: false, message: 'Entity-registry identity fields are immutable.' };
  }
  return editRecordEntry(descriptor, value, path, context, at, (segment) =>
    key.isAllowed(segment) ? descriptor.value : undefined,
  );
}

/*** Descend into one list item; `set` may replace an index or append at the current length. */
function editListItem(
  descriptor: Extract<StructureDescriptor, { readonly kind: 'ordered-list' }>,
  value: StructureValue | undefined,
  path: readonly string[],
  context: EditContext,
  at: readonly string[],
): EditResult {
  const [segment, ...rest] = path;
  if (!Array.isArray(value)) return { ok: false, message: 'Ordered list does not exist.' };
  const items = value as readonly StructureValue[];
  const index = /^(?:0|[1-9]\d*)$/u.test(segment) ? Number(segment) : -1;
  const appending = index === items.length && rest.length === 0 && context.mutation.kind === 'set';
  if (index < 0 || (index >= items.length && !appending)) {
    return { ok: false, message: `List index "${segment}" is out of range.` };
  }

  const nested = edit(descriptor.item, items.at(index), rest, context, [...at, segment]);
  if (!nested.ok) return nested;
  if (nested.value === undefined) {
    return { ok: true, value: [...items.slice(0, index), ...items.slice(index + 1)] };
  }
  return { ok: true, value: [...items.slice(0, index), nested.value, ...items.slice(index + 1)] };
}

/*** Add or remove one set member; membership is the canonical `member: true` entry. */
function editSetMember(
  descriptor: Extract<StructureDescriptor, { readonly kind: 'set' }>,
  value: StructureValue | undefined,
  path: readonly string[],
  context: EditContext,
): EditResult {
  if (context.mutation.kind !== 'set' && context.mutation.kind !== 'unset') {
    return { ok: false, message: 'Set members support only set and unset mutations.' };
  }
  const [member] = path;
  const key = resolveCollectionKey(descriptor.member, context.resolveReference, []);
  if (!key.ok) return { ok: false, message: key.diagnostic.message };
  if (path.length !== 1 || !key.isAllowed(member)) {
    return { ok: false, message: `Set member "${member}" is not allowed.` };
  }
  if (context.mutation.kind === 'set' && context.mutation.value !== true) {
    return { ok: false, message: 'Set members can only be added with the value true.' };
  }

  const base = baseRecord(value, context);
  if (!base.ok) return base;
  return {
    ok: true,
    value: replaceEntry(base.record, member, context.mutation.kind === 'set' ? true : undefined),
  };
}

/*** Descend through the active variant of a discriminated union selected by the current value. */
function editUnionVariant(
  descriptor: Extract<StructureDescriptor, { readonly kind: 'union' }>,
  value: StructureValue | undefined,
  path: readonly string[],
  context: EditContext,
  at: readonly string[],
): EditResult {
  const union = resolveDiscriminatedUnion(descriptor, context.resolveReference, at);
  if (!union.ok) return { ok: false, message: union.diagnostic.message };
  if (!isRecord(value)) {
    return { ok: false, message: 'Select a union variant before editing its fields.' };
  }

  const active = union.variants.find(
    (variant) => variant.literal === readOwnProperty<unknown>(value, union.discriminator),
  );
  return active
    ? edit(active.descriptor, value, path, context, at)
    : { ok: false, message: 'The active union variant is unknown.' };
}

/*** Read the container record, or start an empty one only when the mutation sets a value. */
function baseRecord(
  value: StructureValue | undefined,
  context: EditContext,
):
  | { readonly message: string; readonly ok: false }
  | { readonly ok: true; readonly record: Readonly<Record<string, StructureValue>> } {
  if (isRecord(value)) return { ok: true, record: value };
  if (value === undefined && context.mutation.kind === 'set') return { ok: true, record: {} };
  return { ok: false, message: 'Container to edit does not exist.' };
}

/*** Replace, append or remove one record entry while keeping the order of the others. */
function replaceEntry(
  record: Readonly<Record<string, StructureValue>>,
  key: string,
  value: StructureValue | undefined,
): Readonly<Record<string, StructureValue>> {
  const entries = Object.entries(record);
  if (value === undefined) return Object.fromEntries(entries.filter(([entry]) => entry !== key));
  return Object.fromEntries(
    Object.hasOwn(record, key)
      ? entries.map(([entry, current]) => [entry, entry === key ? value : current])
      : [...entries, [key, value]],
  );
}

/*** Build one mutation rejection at the requested path. */
function reject(mutation: StructureMutation, message: string): StructureValueResult {
  return {
    ok: false,
    diagnostic: { code: 'mutation-rejected', message, path: mutation.path },
  };
}
