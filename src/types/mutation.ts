import type { StructureValue } from './value.js';

/** Outcome of editing one node while applying a mutation; an `undefined` value removes the node. */
export type EditResult =
  | { readonly message: string; readonly ok: false }
  | { readonly ok: true; readonly value: StructureValue | undefined };
