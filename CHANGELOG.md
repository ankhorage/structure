# Changelog

## 0.5.1

### Patch Changes

- e6c6abe: Compile a complete `boolean` domain inside unions as one boolean scalar instead of separate `true` and `false` enum variants.

## 0.5.0

### Minor Changes

- 1c0b6a3: Support nested mutations in unions without a discriminator when the current value matches exactly one variant.

## 0.4.3

### Patch Changes

- ac471f3: Preserve named descriptor references for optional properties.

## 0.4.2

### Patch Changes

- 2df496d: Recognize explicitly marked recursive map interfaces with a readonly string index signature during descriptor compilation.

## 0.4.1

### Patch Changes

- b69c038: Recognize empty recursive interfaces that explicitly extend canonical collection wrappers during descriptor compilation.

## 0.4.0

### Minor Changes

- fbddd5c: Add constrained-string and opaque descriptor semantics to the compiler and value APIs.

## 0.3.0

### Minor Changes

- 1239497: Add an immutable ordered-list move mutation with structural expected-list preconditions.

## 0.2.0

### Minor Changes

- 141e195: Add the standalone structure core (descriptor types and validation, reference resolution, value validation, initial values and immutable mutations) and the build-time `@ankhorage/structure/compiler` entrypoint.

### Patch Changes

- c8b684c: Load the optional `typescript` peer lazily so the `@ankhorage/structure/compiler` entrypoint can be imported from a packed install without it.
