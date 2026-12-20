export { isSerializableSet } from './features/descriptor/isSerializableSet.js';
export { isStructureDescriptor } from './features/descriptor/isStructureDescriptor.js';
export { isStructureDescriptorDocument } from './features/descriptor/isStructureDescriptorDocument.js';
export { createStructureReferenceResolver } from './features/resolution/createStructureReferenceResolver.js';
export { resolveStructure } from './features/resolution/resolveStructure.js';
export { applyMutation } from './features/value/applyMutation.js';
export { createInitialRegistryEntry } from './features/value/createInitialRegistryEntry.js';
export { createInitialValue } from './features/value/createInitialValue.js';
export { createUnionVariantValue } from './features/value/createUnionVariantValue.js';
export { validateValue } from './features/value/validateValue.js';
export type { EntityRegistry, SerializableSet, ValueMap } from './types/collections.js';
export type {
  StructureConstrainedStringDescriptor,
  StructureDescriptor,
  StructureDescriptorDefinition,
  StructureDescriptorDocument,
  StructureDescriptorId,
  StructureDescriptorRegistry,
  StructureEntityRegistryDescriptor,
  StructureEnumDescriptor,
  StructureLiteralValue,
  StructureObjectDescriptor,
  StructureObjectField,
  StructureOpaqueDescriptor,
  StructureOrderedListDescriptor,
  StructureReferenceDescriptor,
  StructureScalarDescriptor,
  StructureScalarType,
  StructureSetDescriptor,
  StructureUnionDescriptor,
  StructureValueMapDescriptor,
} from './types/descriptor.js';
export type {
  StructureDiagnostic,
  StructureDiagnosticCode,
  StructureMutation,
  StructureOperationOptions,
  StructureReferenceResolver,
  StructureResolution,
  StructureValidationResult,
  StructureValue,
  StructureValueResult,
} from './types/value.js';
