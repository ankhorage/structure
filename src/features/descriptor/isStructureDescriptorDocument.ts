import { hasOnlyKeys, isRecord } from '@ankhorage/utility/object';
import { isNonEmptyString } from '@ankhorage/utility/string';

import type {
  StructureDescriptor,
  StructureDescriptorDefinition,
  StructureDescriptorDocument,
  StructureDescriptorId,
  StructureDescriptorRegistry,
} from '../../types/descriptor.js';

import { isStructureDescriptor } from './isStructureDescriptor.js';

/*** Validate a complete package structural-descriptor document and all resolvable references. */
export function isStructureDescriptorDocument(
  value: unknown,
): value is StructureDescriptorDocument {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, [
      'protocolVersion',
      'packageName',
      'packageVersion',
      'roots',
      'descriptors',
    ]) ||
    value.protocolVersion !== 1 ||
    !isNonEmptyString(value.packageName) ||
    !isNonEmptyString(value.packageVersion) ||
    !isRootMap(value.roots) ||
    !isDescriptorRegistry(value.descriptors)
  ) {
    return false;
  }

  const document: StructureDescriptorDocument = {
    protocolVersion: 1,
    packageName: value.packageName,
    packageVersion: value.packageVersion,
    roots: value.roots,
    descriptors: value.descriptors,
  };
  return hasResolvableRoots(document) && isDescriptorGraphValid(document);
}

/*** Validate the root-name to local-descriptor-ID map. */
function isRootMap(value: unknown): value is Readonly<Record<string, StructureDescriptorId>> {
  return (
    isRecord(value) &&
    Object.keys(value).length > 0 &&
    Object.entries(value).every(
      ([name, descriptorId]) => isNonEmptyString(name) && isNonEmptyString(descriptorId),
    )
  );
}

/*** Validate descriptor definitions and enforce record-key to definition-ID identity. */
function isDescriptorRegistry(value: unknown): value is StructureDescriptorRegistry {
  return (
    isRecord(value) &&
    Object.keys(value).length > 0 &&
    Object.entries(value).every(([descriptorId, definition]) =>
      isDefinition(definition, descriptorId),
    )
  );
}

/*** Validate one descriptor definition against its stable registry key. */
function isDefinition(
  value: unknown,
  descriptorId: string,
): value is StructureDescriptorDefinition {
  return (
    isRecord(value) &&
    hasOnlyKeys(value, ['id', 'descriptor']) &&
    value.id === descriptorId &&
    isNonEmptyString(value.id) &&
    isStructureDescriptor(value.descriptor)
  );
}

/*** Require every document root to resolve to one local descriptor definition. */
function hasResolvableRoots(document: StructureDescriptorDocument): boolean {
  const descriptors = new Map(Object.entries(document.descriptors));
  return Object.values(document.roots).every((descriptorId) => descriptors.has(descriptorId));
}

/*** Validate local references, recursive graphs, and string-only collection key/member descriptors. */
function isDescriptorGraphValid(document: StructureDescriptorDocument): boolean {
  const definitions = new Map(Object.entries(document.descriptors));
  return Array.from(definitions.values()).every((definition) =>
    validateGraphNode(definition.descriptor, document, new Set()),
  );
}

/*** Validate one graph node while treating revisited local refs as a valid recursive cycle. */
function validateGraphNode(
  descriptor: StructureDescriptor,
  document: StructureDescriptorDocument,
  visitedRefs: Set<string>,
): boolean {
  switch (descriptor.kind) {
    case 'object':
      return Object.values(descriptor.fields).every((field) =>
        validateGraphNode(field.value, document, new Set(visitedRefs)),
      );
    case 'entity-registry':
    case 'value-map':
      return (
        isStringCompatible(descriptor.key, document, new Set()) &&
        validateGraphNode(descriptor.value, document, new Set(visitedRefs))
      );
    case 'set':
      return isStringCompatible(descriptor.member, document, new Set());
    case 'ordered-list':
      return validateGraphNode(descriptor.item, document, new Set(visitedRefs));
    case 'union':
      return descriptor.variants.every((variant) =>
        validateGraphNode(variant, document, new Set(visitedRefs)),
      );
    case 'ref':
      return validateReference(descriptor, document, visitedRefs);
    default:
      return true;
  }
}

/*** Resolve and validate one local reference while deferring package-qualified refs to composition. */
function validateReference(
  descriptor: Extract<StructureDescriptor, { readonly kind: 'ref' }>,
  document: StructureDescriptorDocument,
  visitedRefs: Set<string>,
): boolean {
  return followLocalReference(descriptor, document, visitedRefs, true, (definition, nextRefs) =>
    validateGraphNode(definition, document, nextRefs),
  );
}

/*** Follow one local reference into its definition; package-qualified refs are accepted and a cycle yields `onCycle`. */
function followLocalReference(
  descriptor: Extract<StructureDescriptor, { readonly kind: 'ref' }>,
  document: StructureDescriptorDocument,
  visitedRefs: Set<string>,
  onCycle: boolean,
  visit: (definition: StructureDescriptor, nextRefs: Set<string>) => boolean,
): boolean {
  if (descriptor.packageName && descriptor.packageName !== document.packageName) return true;
  if (visitedRefs.has(descriptor.id)) return onCycle;

  const definition = new Map(Object.entries(document.descriptors)).get(descriptor.id);
  if (!definition) return false;

  const nextRefs = new Set(visitedRefs);
  nextRefs.add(descriptor.id);
  return visit(definition.descriptor, nextRefs);
}

/*** Prove that a collection key/member descriptor is string-valued when locally resolvable. */
function isStringCompatible(
  descriptor: StructureDescriptor,
  document: StructureDescriptorDocument,
  visitedRefs: Set<string>,
): boolean {
  if (descriptor.kind === 'scalar') return descriptor.type === 'string';
  if (descriptor.kind === 'constrained-string') return true;
  if (descriptor.kind === 'enum') {
    return descriptor.values.every((value) => typeof value === 'string');
  }
  if (descriptor.kind !== 'ref') return false;
  return followLocalReference(descriptor, document, visitedRefs, false, (definition, nextRefs) =>
    isStringCompatible(definition, document, nextRefs),
  );
}
