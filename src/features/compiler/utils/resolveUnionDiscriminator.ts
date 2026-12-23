import type ts from 'typescript';

/*** Resolve a stable discriminator shared by every object-like union variant. */
export function resolveUnionDiscriminator(
  variants: readonly ts.Type[],
  checker: ts.TypeChecker,
): null | string {
  const [first] = variants;
  const candidates = first
    .getProperties()
    .map((property) => property.getName())
    .sort();

  for (const name of candidates) {
    const values = variants.map((variant) => resolveDiscriminatorValue(variant, name, checker));
    if (values.every((value) => value !== null) && new Set(values).size === values.length) {
      return name;
    }
  }
  return null;
}

/*** Resolve one string/number literal discriminator value from an object variant. */
function resolveDiscriminatorValue(
  type: ts.Type,
  name: string,
  checker: ts.TypeChecker,
): null | number | string {
  const property = type.getProperty(name);
  if (!property) return null;
  const declaration = property.valueDeclaration ?? property.declarations?.at(0);
  if (!declaration) return null;

  const value = checker.getTypeOfSymbolAtLocation(property, declaration);
  if (value.isStringLiteral() || value.isNumberLiteral()) return value.value;
  return null;
}
