import { isDeepEqual } from '@ankhorage/utility/object';

import type { EditResult } from '../../../types/mutation.js';
import type { StructureMutation, StructureValue } from '../../../types/value.js';

/*** Move one current ordered-list item after checking the required structural snapshot precondition. */
export function moveOrderedListItem(
  value: StructureValue | undefined,
  mutation: Extract<StructureMutation, { readonly kind: 'move-ordered-list-item' }>,
): EditResult {
  if (!Array.isArray(value)) return { ok: false, message: 'Ordered list does not exist.' };
  const items = value as readonly StructureValue[];
  if (!isDeepEqual(items, mutation.expectedList)) {
    return { ok: false, message: 'Ordered list has changed since the expected snapshot.' };
  }
  if (
    !Number.isInteger(mutation.sourceIndex) ||
    !Number.isInteger(mutation.destinationIndex) ||
    mutation.sourceIndex < 0 ||
    mutation.destinationIndex < 0 ||
    mutation.sourceIndex >= items.length ||
    mutation.destinationIndex >= items.length
  ) {
    return { ok: false, message: 'Ordered-list move indices are out of range.' };
  }
  if (mutation.sourceIndex === mutation.destinationIndex) return { ok: true, value: items };

  const moved = items[mutation.sourceIndex];
  const remaining = [
    ...items.slice(0, mutation.sourceIndex),
    ...items.slice(mutation.sourceIndex + 1),
  ];
  return {
    ok: true,
    value: [
      ...remaining.slice(0, mutation.destinationIndex),
      moved,
      ...remaining.slice(mutation.destinationIndex),
    ],
  };
}
