import type { EntityRegistry, ValueMap } from './collections.js';

export type StructureDescriptorId = string;

export type StructureScalarType = 'boolean' | 'integer' | 'null' | 'number' | 'string';

export type StructureLiteralValue = boolean | null | number | string;

export interface StructureScalarDescriptor {
  readonly kind: 'scalar';
  readonly type: StructureScalarType;
}

/** A string constrained by static segments separated by arbitrary string interpolations. */
export interface StructureConstrainedStringDescriptor {
  readonly kind: 'constrained-string';
  readonly segments: readonly string[];
}

/** A serializable value whose internal shape is intentionally not structurally described or editable. */
export interface StructureOpaqueDescriptor {
  readonly kind: 'opaque';
  /** Restrict an opaque value to a serializable record when its source type is `Record<string, unknown>`. */
  readonly type?: 'object';
}

export interface StructureEnumDescriptor {
  readonly kind: 'enum';
  readonly values: readonly StructureLiteralValue[];
}

export interface StructureObjectField {
  readonly value: StructureDescriptor;
  readonly optional?: boolean;
}

export interface StructureObjectDescriptor {
  readonly fields: ValueMap<string, StructureObjectField>;
  readonly kind: 'object';
}

export interface StructureEntityRegistryDescriptor {
  readonly key: StructureDescriptor;
  readonly kind: 'entity-registry';
  readonly value: StructureDescriptor;
  readonly identityField?: string;
}

export interface StructureValueMapDescriptor {
  readonly key: StructureDescriptor;
  readonly kind: 'value-map';
  readonly value: StructureDescriptor;
}

export interface StructureSetDescriptor {
  readonly kind: 'set';
  readonly member: StructureDescriptor;
}

export interface StructureOrderedListDescriptor {
  readonly item: StructureDescriptor;
  readonly kind: 'ordered-list';
}

export interface StructureUnionDescriptor {
  readonly kind: 'union';
  readonly variants: readonly StructureDescriptor[];
  readonly discriminator?: string;
}

export interface StructureReferenceDescriptor {
  readonly id: StructureDescriptorId;
  readonly kind: 'ref';
  readonly packageName?: string;
}

export type StructureDescriptor =
  | StructureConstrainedStringDescriptor
  | StructureEntityRegistryDescriptor
  | StructureEnumDescriptor
  | StructureObjectDescriptor
  | StructureOpaqueDescriptor
  | StructureOrderedListDescriptor
  | StructureReferenceDescriptor
  | StructureScalarDescriptor
  | StructureSetDescriptor
  | StructureUnionDescriptor
  | StructureValueMapDescriptor;

export interface StructureDescriptorDefinition {
  readonly descriptor: StructureDescriptor;
  readonly id: StructureDescriptorId;
}

export type StructureDescriptorRegistry = EntityRegistry<
  StructureDescriptorId,
  StructureDescriptorDefinition,
  'id'
>;

export interface StructureDescriptorDocument {
  readonly descriptors: StructureDescriptorRegistry;
  readonly packageName: string;
  readonly packageVersion: string;
  readonly protocolVersion: 1;
  readonly roots: ValueMap<string, StructureDescriptorId>;
}
