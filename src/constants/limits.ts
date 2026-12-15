/** Maximum structure/value nesting depth; bounds recursion over cyclic or hostile input. */
export const MAX_STRUCTURE_DEPTH = 64;

/** Keys that are never accepted as collection keys or path segments. */
export const UNSAFE_STRUCTURE_KEYS: ReadonlySet<string> = new Set(['__proto__']);
