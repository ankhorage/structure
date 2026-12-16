import type { StructureDescriptor, StructureReferenceDescriptor } from './descriptor.js';

/** JSON-safe runtime value described by a structure. Missing is `undefined`, never `null`. */
export type StructureValue =
  | boolean
  | null
  | number
  | readonly StructureValue[]
  | string
  | { readonly [key: string]: StructureValue };

export type StructureDiagnosticCode =
  | 'cyclic-reference'
  | 'invalid-value'
  | 'limit-exceeded'
  | 'mutation-rejected'
  | 'unresolved-reference'
  | 'unsupported-structure';

export interface StructureDiagnostic {
  readonly code: StructureDiagnosticCode;
  readonly message: string;
  /** Value path; ordered-list items use their decimal index as a segment. */
  readonly path: readonly string[];
}

/** Resolves one reference to its descriptor, or `undefined` when its owner is unknown. */
export type StructureReferenceResolver = (
  reference: StructureReferenceDescriptor,
) => StructureDescriptor | undefined;

export interface StructureOperationOptions {
  readonly resolveReference?: StructureReferenceResolver;
}

export type StructureValidationResult =
  | { readonly diagnostics: readonly StructureDiagnostic[]; readonly ok: false }
  | { readonly ok: true };

export type StructureValueResult =
  | { readonly diagnostic: StructureDiagnostic; readonly ok: false }
  | { readonly ok: true; readonly value: StructureValue };

export type StructureResolution =
  | { readonly diagnostic: StructureDiagnostic; readonly ok: false }
  | { readonly ok: true; readonly structure: StructureDescriptor };

export type StructureMutation =
  | {
      readonly destinationIndex: number;
      readonly expectedList: readonly StructureValue[];
      readonly kind: 'move-ordered-list-item';
      readonly path: readonly string[];
      readonly sourceIndex: number;
    }
  | {
      readonly fromKey: string;
      readonly kind: 'rename-key';
      readonly path: readonly string[];
      readonly toKey: string;
    }
  | {
      readonly kind: 'set';
      readonly path: readonly string[];
      readonly value: StructureValue;
    }
  | {
      readonly kind: 'unset';
      readonly path: readonly string[];
    };
