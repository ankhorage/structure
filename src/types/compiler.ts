import type ts from 'typescript';

import type { StructureDescriptorDefinition, StructureDescriptorDocument } from './descriptor.js';

export interface StructureCompilerRoot {
  /** Name of the exported TypeScript type that is the structure root. */
  readonly export: string;
  /** Project-relative source file that exports the root. */
  readonly source: string;
}

export interface StructureCompilerOptions {
  /** Project directory containing `tsconfig.json`. */
  readonly directory: string;
  readonly packageName: string;
  readonly packageVersion: string;
  readonly roots: Readonly<Record<string, StructureCompilerRoot>>;
}

export interface StructureCompilerArtifact {
  readonly compilerVersion: string;
  readonly document: StructureDescriptorDocument;
  /** `sha256:` digest over the TypeScript compiler version and the document. */
  readonly fingerprint: string;
}

export interface StructureCompilerContext {
  readonly checker: ts.TypeChecker;
  readonly definitions: Map<string, StructureDescriptorDefinition>;
  readonly definitionSymbols: Map<string, ts.Symbol>;
  readonly packageName: string;
  readonly program: ts.Program;
  readonly resolving: Set<string>;
  readonly targetDirectory: string;
}
