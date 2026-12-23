import type ts from 'typescript';

import type { StructureCompilerContext } from '../../../types/compiler.js';
import type {
  StructureDescriptor,
  StructureLiteralValue,
  StructureObjectField,
} from '../../../types/descriptor.js';

import { resolveSemanticStructureWrapper } from './resolveSemanticStructureWrapper.js';
import { resolveStructureSymbolPackage } from './resolveStructureSymbolPackage.js';
import { resolveUnionDiscriminator } from './resolveUnionDiscriminator.js';
import { tsRuntime } from './typescriptRuntime.js';

/*** Resolve one TypeScript type into the canonical structural descriptor graph. */
export function resolveStructureType(
  type: ts.Type,
  context: StructureCompilerContext,
  inlineSymbol?: ts.Symbol,
): StructureDescriptor {
  const wrapper = resolveSemanticStructureWrapper({ kind: 'type', type }, context, (value) =>
    resolveStructureType(value, context),
  );
  if (wrapper) return wrapper;
  const opaque = resolveOpaqueType(type, context.checker);
  if (opaque) return opaque;

  const symbol = resolveNamedSymbol(type);
  if (symbol && symbol !== inlineSymbol) return resolveNamedType(symbol, type, context);
  return resolveTypeBody(type, context);
}

/*** Resolve a named local type by reference or preserve an external owner reference. */
function resolveNamedType(
  symbol: ts.Symbol,
  type: ts.Type,
  context: StructureCompilerContext,
): StructureDescriptor {
  const owner = resolveStructureSymbolPackage(symbol, context);
  const id = stableSymbolName(symbol);
  if (owner && owner !== context.packageName) return { kind: 'ref', packageName: owner, id };

  ensureStructureDefinition(symbol, type, context);
  return { kind: 'ref', id };
}

/*** Materialize one local named descriptor exactly once while supporting recursive references. */
function ensureStructureDefinition(
  symbol: ts.Symbol,
  type: ts.Type,
  context: StructureCompilerContext,
): void {
  const id = stableSymbolName(symbol);
  const previous = context.definitionSymbols.get(id);
  if (previous && previous !== symbol) {
    throw new Error(`Duplicate structural descriptor id "${id}" in ${context.packageName}.`);
  }
  if (context.definitions.has(id) || context.resolving.has(id)) return;

  context.definitionSymbols.set(id, symbol);
  context.resolving.add(id);
  const descriptor = resolveStructureType(type, context, symbol);
  context.definitions.set(id, { id, descriptor });
  context.resolving.delete(id);
}

/*** Resolve primitives, literals, arrays, unions, and fixed object shapes. */
function resolveTypeBody(type: ts.Type, context: StructureCompilerContext): StructureDescriptor {
  const primitive = resolvePrimitive(type, context.checker);
  if (primitive) return primitive;

  const literal = resolveLiteral(type, context.checker);
  if (literal !== undefined) return { kind: 'enum', values: [literal] };
  const constrainedString = resolveConstrainedString(type, context);
  if (constrainedString) return constrainedString;
  if (type.isUnion()) return resolveUnion(type, context);

  const arrayItem = resolveArrayItem(type, context.checker);
  if (arrayItem) {
    return { kind: 'ordered-list', item: resolveStructureType(arrayItem, context) };
  }
  if ((type.flags & tsRuntime.TypeFlags.Object) !== 0) return resolveObject(type, context);

  throw unsupportedType(type, context, 'unsupported TypeScript type');
}

/** Resolve intentionally indeterminate values while preserving a record's object boundary. */
function resolveOpaqueType(type: ts.Type, checker: ts.TypeChecker): null | StructureDescriptor {
  if ((type.flags & tsRuntime.TypeFlags.Unknown) !== 0) return { kind: 'opaque' };
  const stringIndex = checker.getIndexTypeOfType(type, tsRuntime.IndexKind.String);
  if (
    (type.flags & tsRuntime.TypeFlags.Object) !== 0 &&
    ((stringIndex?.flags ?? 0) & tsRuntime.TypeFlags.Unknown) !== 0 &&
    type.getProperties().length === 0
  ) {
    return { kind: 'opaque', type: 'object' };
  }
  return null;
}

/** Resolve template literals composed solely of string interpolations into their exact static segments. */
function resolveConstrainedString(
  type: ts.Type,
  context: StructureCompilerContext,
): null | StructureDescriptor {
  if ((type.flags & tsRuntime.TypeFlags.TemplateLiteral) === 0) return null;

  const template = type as ts.TemplateLiteralType;
  if (template.types.some((part) => (part.flags & tsRuntime.TypeFlags.String) === 0)) {
    throw unsupportedType(type, context, 'unsupported template-literal interpolation');
  }
  if (template.texts.every((segment) => segment.length === 0)) {
    throw unsupportedType(type, context, 'unconstrained template-literal type');
  }
  return { kind: 'constrained-string', segments: template.texts };
}

/*** Resolve JSON-safe scalar primitives. */
function resolvePrimitive(type: ts.Type, checker: ts.TypeChecker): null | StructureDescriptor {
  if ((type.flags & tsRuntime.TypeFlags.String) !== 0) return { kind: 'scalar', type: 'string' };
  if (isOpenStringIntersection(type, checker)) return { kind: 'scalar', type: 'string' };
  if ((type.flags & tsRuntime.TypeFlags.Number) !== 0) return { kind: 'scalar', type: 'number' };
  if ((type.flags & tsRuntime.TypeFlags.Boolean) !== 0) return { kind: 'scalar', type: 'boolean' };
  if ((type.flags & tsRuntime.TypeFlags.Null) !== 0) return { kind: 'scalar', type: 'null' };
  return null;
}

/*** Recognize TypeScript's autocomplete-friendly `string & {}` pattern as scalar string semantics. */
function isOpenStringIntersection(type: ts.Type, checker: ts.TypeChecker): boolean {
  if (!type.isIntersection()) return false;

  const stringMembers = type.types.filter(
    (member) => (member.flags & tsRuntime.TypeFlags.String) !== 0,
  );
  if (stringMembers.length !== 1) return false;

  const objectMembers = type.types.filter(
    (member) => (member.flags & tsRuntime.TypeFlags.String) === 0,
  );
  const allEmptyObjects = objectMembers.every((member) => isEmptyObjectType(member, checker));
  return objectMembers.length > 0 && allEmptyObjects;
}

/*** Accept only structurally empty object members when recognizing an open-string intersection. */
function isEmptyObjectType(type: ts.Type, checker: ts.TypeChecker): boolean {
  return (
    (type.flags & tsRuntime.TypeFlags.Object) !== 0 &&
    type.getProperties().length === 0 &&
    type.getCallSignatures().length === 0 &&
    type.getConstructSignatures().length === 0 &&
    checker.getIndexTypeOfType(type, tsRuntime.IndexKind.String) === undefined &&
    checker.getIndexTypeOfType(type, tsRuntime.IndexKind.Number) === undefined
  );
}

/*** Resolve one scalar literal while leaving non-literal types untouched. */
function resolveLiteral(type: ts.Type, checker: ts.TypeChecker): StructureLiteralValue | undefined {
  if (type.isStringLiteral()) return type.value;
  if (type.isNumberLiteral()) return type.value;
  if ((type.flags & tsRuntime.TypeFlags.BooleanLiteral) !== 0) {
    return checker.typeToString(type) === 'true';
  }
  if ((type.flags & tsRuntime.TypeFlags.Null) !== 0) return null;
  return undefined;
}

/*** Resolve finite literal unions or a deterministic general union descriptor. */
function resolveUnion(type: ts.UnionType, context: StructureCompilerContext): StructureDescriptor {
  const effective = type.types.filter(
    (entry) => (entry.flags & tsRuntime.TypeFlags.Undefined) === 0,
  );
  if (effective.length === 0) throw unsupportedType(type, context, 'undefined-only union');

  if (effective.length === 1) return resolveStructureType(effective[0], context);

  const literals = effective.map((entry) => resolveLiteral(entry, context.checker));
  if (literals.includes(true) && literals.includes(false)) {
    return resolveBooleanDomainUnion(effective, context);
  }
  if (literals.every(isDefinedLiteral)) {
    return { kind: 'enum', values: sortLiterals(literals) };
  }

  if (
    effective.some((entry) => isOpenStringIntersection(entry, context.checker)) &&
    effective.every(
      (entry) => entry.isStringLiteral() || isOpenStringIntersection(entry, context.checker),
    )
  ) {
    return { kind: 'scalar', type: 'string' };
  }

  const variants = sortVariants(effective.map((entry) => resolveStructureType(entry, context)));
  const discriminator = resolveUnionDiscriminator(effective, context.checker);
  return { kind: 'union', variants, ...(discriminator ? { discriminator } : {}) };
}

/*** Collapse TypeScript's expanded `true | false` members back into one boolean scalar. */
function resolveBooleanDomainUnion(
  members: readonly ts.Type[],
  context: StructureCompilerContext,
): StructureDescriptor {
  const boolean: StructureDescriptor = { kind: 'scalar', type: 'boolean' };
  const others = members.filter(
    (entry) => (entry.flags & tsRuntime.TypeFlags.BooleanLiteral) === 0,
  );
  if (others.length === 0) return boolean;

  // The finite enum this replaces started at `false`, so boolean stays first.
  const literals = others.map((entry) => resolveLiteral(entry, context.checker));
  if (literals.every(isDefinedLiteral)) {
    const companion: StructureDescriptor =
      others.length > 1
        ? { kind: 'enum', values: sortLiterals(literals) }
        : resolveStructureType(others[0], context);
    return { kind: 'union', variants: [boolean, companion] };
  }

  // Boolean takes the sort position of `false`, preserving which variant comes first.
  const placeholder: StructureDescriptor = { kind: 'enum', values: [false] };
  const companions = others.map((entry) => resolveStructureType(entry, context));
  const variants = sortVariants([placeholder, ...companions]).map((variant) =>
    variant === placeholder ? boolean : variant,
  );
  return { kind: 'union', variants };
}

/*** Order union variants deterministically by their serialized descriptor. */
function sortVariants(variants: readonly StructureDescriptor[]): readonly StructureDescriptor[] {
  return [...variants].sort((left, right) =>
    JSON.stringify(left).localeCompare(JSON.stringify(right)),
  );
}

/*** Narrow an optional scalar literal after union projection. */
function isDefinedLiteral(
  value: StructureLiteralValue | undefined,
): value is StructureLiteralValue {
  return value !== undefined;
}

/*** Resolve a homogeneous Array/ReadonlyArray element type while rejecting tuples. */
function resolveArrayItem(type: ts.Type, checker: ts.TypeChecker): null | ts.Type {
  if (checker.isTupleType(type)) {
    throw new Error('Tuple types are not supported by structural descriptor generation.');
  }
  if (checker.isArrayType(type)) {
    return checker.getTypeArguments(type as ts.TypeReference).at(0) ?? null;
  }
  if ((type.flags & tsRuntime.TypeFlags.Object) === 0) return null;

  const symbolName = type.getSymbol()?.getName();
  if (symbolName !== 'ReadonlyArray') return null;
  return checker.getTypeArguments(type as ts.TypeReference).at(0) ?? null;
}

/*** Resolve a fixed object shape and reject unmarked records or executable objects. */
function resolveObject(type: ts.Type, context: StructureCompilerContext): StructureDescriptor {
  if (type.getCallSignatures().length > 0 || type.getConstructSignatures().length > 0) {
    throw unsupportedType(type, context, 'callable/class-like object');
  }
  if (context.checker.getIndexTypeOfType(type, tsRuntime.IndexKind.String)) {
    throw unsupportedType(type, context, 'unmarked string-indexed record');
  }

  const fields = Object.fromEntries(
    type
      .getProperties()
      .map((property) => resolveObjectField(property, context))
      .sort(([left], [right]) => left.localeCompare(right)),
  );
  return { kind: 'object', fields };
}

/*** Resolve one object property including optionality while rejecting methods. */
function resolveObjectField(
  property: ts.Symbol,
  context: StructureCompilerContext,
): readonly [string, StructureObjectField] {
  const declaration = property.valueDeclaration ?? property.declarations?.at(0);
  if (!declaration) throw new Error(`Property "${property.getName()}" has no source declaration.`);
  if (tsRuntime.isMethodDeclaration(declaration) || tsRuntime.isMethodSignature(declaration)) {
    throw new Error(`Method "${property.getName()}" is not a serializable structural field.`);
  }

  const propertyType = context.checker.getTypeOfSymbolAtLocation(property, declaration);
  try {
    const declaredType = resolveDeclaredPropertyType(declaration, context);
    return [
      property.getName(),
      {
        value: declaredType ?? resolveStructureType(propertyType, context),
        ...((property.flags & tsRuntime.SymbolFlags.Optional) !== 0 ? { optional: true } : {}),
      },
    ];
  } catch (error) {
    throw new Error(
      `Cannot generate field "${property.getName()}": ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}

/*** Resolve the source-level property type so optional-property expansion cannot lose named identity. */
function resolveDeclaredPropertyType(
  declaration: ts.Declaration,
  context: StructureCompilerContext,
): null | StructureDescriptor {
  if (!hasDeclaredTypeNode(declaration)) return null;

  const wrapper = resolveSemanticStructureWrapper(
    { kind: 'node', node: declaration.type },
    context,
    (value) => resolveStructureType(value, context),
  );
  if (wrapper) return wrapper;

  return resolveStructureType(context.checker.getTypeFromTypeNode(declaration.type), context);
}

/*** Narrow property declarations that carry a source-level type node. */
function hasDeclaredTypeNode(
  declaration: ts.Declaration,
): declaration is (ts.PropertyDeclaration | ts.PropertySignature) & { readonly type: ts.TypeNode } {
  return (
    (tsRuntime.isPropertyDeclaration(declaration) || tsRuntime.isPropertySignature(declaration)) &&
    declaration.type !== undefined
  );
}

/*** Return the meaningful alias/interface symbol for reference identity. */
function resolveNamedSymbol(type: ts.Type): null | ts.Symbol {
  const symbol = type.aliasSymbol ?? type.getSymbol();
  if (!symbol) return null;

  const name = symbol.getName();
  return name.startsWith('__') || name === 'Array' || name === 'ReadonlyArray' ? null : symbol;
}

/*** Require one stable source-level symbol name independent of declaration file paths. */
function stableSymbolName(symbol: ts.Symbol): string {
  const name = symbol.getName();
  if (name.startsWith('__')) throw new Error('Structural descriptor symbols need stable names.');
  return name;
}

/*** Sort finite scalar values deterministically without changing scalar identity. */
function sortLiterals(values: readonly StructureLiteralValue[]): readonly StructureLiteralValue[] {
  return [...values].sort((left, right) =>
    `${typeof left}:${String(left)}`.localeCompare(`${typeof right}:${String(right)}`),
  );
}

/*** Create one actionable unsupported-type error without exposing source paths. */
function unsupportedType(type: ts.Type, context: StructureCompilerContext, reason: string): Error {
  return new Error(
    `Cannot generate structure for ${context.checker.typeToString(type)}: ${reason}.`,
  );
}
