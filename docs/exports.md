# Public API

## applyMutation

Kind: `function`
Module: `src/features/value/applyMutation.ts`
Source: `src/features/value/applyMutation.ts:26:1`

Apply one path-safe mutation immutably, then require the whole result to be valid for the structure.

### Signatures

- `(structure: StructureDescriptor, current: StructureValue | undefined, mutation: StructureMutation, options?: StructureOperationOptions) => StructureValueResult`
  - current: `StructureValue | undefined`
  - mutation: `StructureMutation`
  - options: `StructureOperationOptions` (optional)
  - structure: `StructureDescriptor`
  - returns: `StructureValueResult`

## createInitialRegistryEntry

Kind: `function`
Module: `src/features/value/createInitialRegistryEntry.ts`
Source: `src/features/value/createInitialRegistryEntry.ts:12:1`

Create a new registry entity whose declared identity field is materialized from its stable record key.

### Signatures

- `(registry: StructureDescriptor, key: string, options?: StructureOperationOptions) => StructureValueResult`
  - key: `string`
  - options: `StructureOperationOptions` (optional)
  - registry: `StructureDescriptor`
  - returns: `StructureValueResult`

## createInitialValue

Kind: `function`
Module: `src/features/value/createInitialValue.ts`
Source: `src/features/value/createInitialValue.ts:21:1`

Create the deterministic minimal valid value: required fields only, empty collections, first enum/union member. Never succeeds with a value that the structure itself rejects.

### Signatures

- `(structure: StructureDescriptor, options?: StructureOperationOptions) => StructureValueResult`
  - options: `StructureOperationOptions` (optional)
  - structure: `StructureDescriptor`
  - returns: `StructureValueResult`

## createStructureReferenceResolver

Kind: `function`
Module: `src/features/resolution/createStructureReferenceResolver.ts`
Source: `src/features/resolution/createStructureReferenceResolver.ts:11:1`

Create a resolver for one document's own descriptors; foreign package references go to the optional external resolver.

### Signatures

- `(document: StructureDescriptorDocument, external?: StructureReferenceResolver | undefined) => StructureReferenceResolver`
  - document: `StructureDescriptorDocument`
  - external: `StructureReferenceResolver | undefined` (optional)
  - returns: `StructureReferenceResolver`

## createUnionVariantValue

Kind: `function`
Module: `src/features/value/createUnionVariantValue.ts`
Source: `src/features/value/createUnionVariantValue.ts:20:1`

Switch a discriminated union to another variant, carrying over only fields with identical structure.

### Signatures

- `(union: StructureDescriptor, variant: StructureLiteralValue, current: StructureValue | undefined, options?: StructureOperationOptions) => StructureValueResult`
  - current: `StructureValue | undefined`
  - options: `StructureOperationOptions` (optional)
  - union: `StructureDescriptor`
  - variant: `StructureLiteralValue`
  - returns: `StructureValueResult`

## EntityRegistry

Kind: `unknown`
Module: `src/types/collections.ts`
Source: `src/types/collections.ts:2:1`

## isSerializableSet

Kind: `function`
Module: `src/features/descriptor/isSerializableSet.ts`
Source: `src/features/descriptor/isSerializableSet.ts:6:1`

Validate the canonical JSON-safe representation for unordered string membership.

### Signatures

- `(value: unknown) => boolean`
  - value: `unknown`
  - returns: `boolean`

## isStructureDescriptor

Kind: `function`
Module: `src/features/descriptor/isStructureDescriptor.ts`
Source: `src/features/descriptor/isStructureDescriptor.ts:11:1`

Validate one standalone structural descriptor without resolving external/local references.

### Signatures

- `(value: unknown) => boolean`
  - value: `unknown`
  - returns: `boolean`

## isStructureDescriptorDocument

Kind: `function`
Module: `src/features/descriptor/isStructureDescriptorDocument.ts`
Source: `src/features/descriptor/isStructureDescriptorDocument.ts:15:1`

Validate a complete package structural-descriptor document and all resolvable references.

### Signatures

- `(value: unknown) => boolean`
  - value: `unknown`
  - returns: `boolean`

## resolveStructure

Kind: `function`
Module: `src/features/resolution/resolveStructure.ts`
Source: `src/features/resolution/resolveStructure.ts:14:1`

Resolve a named document root to its canonical descriptor, following root aliases and foreign references.

### Signatures

- `(document: StructureDescriptorDocument, root: string, external?: StructureReferenceResolver | undefined) => StructureResolution`
  - document: `StructureDescriptorDocument`
  - external: `StructureReferenceResolver | undefined` (optional)
  - root: `string`
  - returns: `StructureResolution`

## SerializableSet

Kind: `unknown`
Module: `src/types/collections.ts`
Source: `src/types/collections.ts:12:1`

## StructureConstrainedStringDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:15:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| kind | property | `"constrained-string"` | yes |  |
| segments | property | `readonly string[]` | yes |  |

## StructureDescriptor

Kind: `unknown`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:77:1`

## StructureDescriptorDefinition

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:90:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| descriptor | property | `StructureDescriptor` | yes |  |
| id | property | `string` | yes |  |

## StructureDescriptorDocument

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:101:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| descriptors | property | `StructureDescriptorRegistry` | yes |  |
| packageName | property | `string` | yes |  |
| packageVersion | property | `string` | yes |  |
| protocolVersion | property | `1` | yes |  |
| roots | property | `Readonly<Record<string, string>>` | yes |  |

## StructureDescriptorId

Kind: `unknown`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:3:1`

## StructureDescriptorRegistry

Kind: `unknown`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:95:1`

## StructureDiagnostic

Kind: `type`
Module: `src/types/value.ts`
Source: `src/types/value.ts:20:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| code | property | `StructureDiagnosticCode` | yes |  |
| message | property | `string` | yes |  |
| path | property | `readonly string[]` | yes |  |

## StructureDiagnosticCode

Kind: `unknown`
Module: `src/types/value.ts`
Source: `src/types/value.ts:12:1`

## StructureEntityRegistryDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:42:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| identityField | property | `string \| undefined` | no |  |
| key | property | `StructureDescriptor` | yes |  |
| kind | property | `"entity-registry"` | yes |  |
| value | property | `StructureDescriptor` | yes |  |

## StructureEnumDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:27:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| kind | property | `"enum"` | yes |  |
| values | property | `readonly StructureLiteralValue[]` | yes |  |

## StructureLiteralValue

Kind: `unknown`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:7:1`

## StructureMutation

Kind: `unknown`
Module: `src/types/value.ts`
Source: `src/types/value.ts:48:1`

## StructureObjectDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:37:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| fields | property | `Readonly<Record<string, StructureObjectField>>` | yes |  |
| kind | property | `"object"` | yes |  |

## StructureObjectField

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:32:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| optional | property | `boolean \| undefined` | no |  |
| value | property | `StructureDescriptor` | yes |  |

## StructureOpaqueDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:21:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| kind | property | `"opaque"` | yes |  |
| type | property | `"object" \| undefined` | no |  |

## StructureOperationOptions

Kind: `type`
Module: `src/types/value.ts`
Source: `src/types/value.ts:32:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| resolveReference | property | `StructureReferenceResolver \| undefined` | no |  |

## StructureOrderedListDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:60:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| item | property | `StructureDescriptor` | yes |  |
| kind | property | `"ordered-list"` | yes |  |

## StructureReferenceDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:71:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| id | property | `string` | yes |  |
| kind | property | `"ref"` | yes |  |
| packageName | property | `string \| undefined` | no |  |

## StructureReferenceResolver

Kind: `unknown`
Module: `src/types/value.ts`
Source: `src/types/value.ts:28:1`

## StructureResolution

Kind: `unknown`
Module: `src/types/value.ts`
Source: `src/types/value.ts:44:1`

## StructureScalarDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:9:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| kind | property | `"scalar"` | yes |  |
| type | property | `StructureScalarType` | yes |  |

## StructureScalarType

Kind: `unknown`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:5:1`

## StructureSetDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:55:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| kind | property | `"set"` | yes |  |
| member | property | `StructureDescriptor` | yes |  |

## StructureUnionDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:65:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| discriminator | property | `string \| undefined` | no |  |
| kind | property | `"union"` | yes |  |
| variants | property | `readonly StructureDescriptor[]` | yes |  |

## StructureValidationResult

Kind: `unknown`
Module: `src/types/value.ts`
Source: `src/types/value.ts:36:1`

## StructureValue

Kind: `unknown`
Module: `src/types/value.ts`
Source: `src/types/value.ts:4:1`

## StructureValueMapDescriptor

Kind: `type`
Module: `src/types/descriptor.ts`
Source: `src/types/descriptor.ts:49:1`

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| key | property | `StructureDescriptor` | yes |  |
| kind | property | `"value-map"` | yes |  |
| value | property | `StructureDescriptor` | yes |  |

## StructureValueResult

Kind: `unknown`
Module: `src/types/value.ts`
Source: `src/types/value.ts:40:1`

## validateValue

Kind: `function`
Module: `src/features/value/validateValue.ts`
Source: `src/features/value/validateValue.ts:28:1`

Validate a runtime value against a structure and report every violation with its value path.

### Signatures

- `(structure: StructureDescriptor, value: unknown, options?: StructureOperationOptions) => StructureValidationResult`
  - options: `StructureOperationOptions` (optional)
  - structure: `StructureDescriptor`
  - value: `unknown`
  - returns: `StructureValidationResult`

## ValueMap

Kind: `unknown`
Module: `src/types/collections.ts`
Source: `src/types/collections.ts:9:1`
