import { isRecord } from '@ankhorage/utility/object';

import type { SerializableSet } from '../../types/collections.js';

/*** Validate the canonical JSON-safe representation for unordered string membership. */
export function isSerializableSet(value: unknown): value is SerializableSet {
  return isRecord(value) && Object.values(value).every((member) => member === true);
}
