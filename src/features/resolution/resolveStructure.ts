import { readOwnProperty } from '@ankhorage/utility/object';

import type {
  StructureDescriptorDefinition,
  StructureDescriptorDocument,
} from '../../types/descriptor.js';
import type { StructureReferenceResolver, StructureResolution } from '../../types/value.js';
import { dereferenceStructure } from '../../utils/dereferenceStructure.js';
import { isStructureDescriptorDocument } from '../descriptor/isStructureDescriptorDocument.js';

import { createStructureReferenceResolver } from './createStructureReferenceResolver.js';

/*** Resolve a named document root to its canonical descriptor, following root aliases and foreign references. */
export function resolveStructure(
  document: StructureDescriptorDocument,
  root: string,
  external?: StructureReferenceResolver,
): StructureResolution {
  if (!isStructureDescriptorDocument(document)) {
    return {
      ok: false,
      diagnostic: {
        code: 'unsupported-structure',
        message: 'Structure document is not a valid descriptor document.',
        path: [],
      },
    };
  }
  const id = readOwnProperty<string>(document.roots, root);
  const definition =
    id === undefined
      ? undefined
      : readOwnProperty<StructureDescriptorDefinition>(document.descriptors, id);
  if (!definition) {
    return {
      ok: false,
      diagnostic: {
        code: 'unresolved-reference',
        message: `Structure root "${root}" does not exist.`,
        path: [],
      },
    };
  }

  const resolved = dereferenceStructure(
    definition.descriptor,
    createStructureReferenceResolver(document, external),
    new Set(),
    [],
  );
  return resolved.ok ? { ok: true, structure: resolved.descriptor } : resolved;
}
