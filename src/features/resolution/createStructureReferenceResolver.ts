import { readOwnProperty } from '@ankhorage/utility/object';

import type {
  StructureDescriptor,
  StructureDescriptorDefinition,
  StructureDescriptorDocument,
} from '../../types/descriptor.js';
import type { StructureReferenceResolver } from '../../types/value.js';

/*** Create a resolver for one document's own descriptors; foreign package references go to the optional external resolver. */
export function createStructureReferenceResolver(
  document: StructureDescriptorDocument,
  external?: StructureReferenceResolver,
): StructureReferenceResolver {
  return (reference) => {
    const owner = reference.packageName ?? document.packageName;
    if (owner !== document.packageName) return external?.(reference);

    const definition = readOwnProperty<StructureDescriptorDefinition>(
      document.descriptors,
      reference.id,
    );
    if (!definition) return undefined;

    // A package-qualified reference crosses into this document, so its unqualified
    // nested references keep meaning "this document" only if they are qualified here.
    return reference.packageName === undefined
      ? definition.descriptor
      : qualifyReferences(definition.descriptor, document.packageName);
  };
}

/*** Attach the owning package to every unqualified reference inside one descriptor. */
function qualifyReferences(
  descriptor: StructureDescriptor,
  packageName: string,
): StructureDescriptor {
  switch (descriptor.kind) {
    case 'constrained-string':
    case 'opaque':
    case 'enum':
    case 'scalar':
      return descriptor;
    case 'ref':
      return descriptor.packageName === undefined ? { ...descriptor, packageName } : descriptor;
    case 'object':
      return {
        ...descriptor,
        fields: Object.fromEntries(
          Object.entries(descriptor.fields).map(([name, field]) => [
            name,
            { ...field, value: qualifyReferences(field.value, packageName) },
          ]),
        ),
      };
    case 'entity-registry':
    case 'value-map':
      return {
        ...descriptor,
        key: qualifyReferences(descriptor.key, packageName),
        value: qualifyReferences(descriptor.value, packageName),
      };
    case 'set':
      return { ...descriptor, member: qualifyReferences(descriptor.member, packageName) };
    case 'ordered-list':
      return { ...descriptor, item: qualifyReferences(descriptor.item, packageName) };
    case 'union':
      return {
        ...descriptor,
        variants: descriptor.variants.map((variant) => qualifyReferences(variant, packageName)),
      };
  }
}
