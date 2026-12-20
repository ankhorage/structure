import type ts from 'typescript';

import type { StructureCompilerContext } from '../../../types/compiler.js';
import type { StructureDescriptor } from '../../../types/descriptor.js';

import { resolveStructureSymbolPackage } from './resolveStructureSymbolPackage.js';
import { tsRuntime } from './typescriptRuntime.js';

type ResolveType = (type: ts.Type) => StructureDescriptor;

type WrapperInput =
  | { readonly kind: 'node'; readonly node: ts.TypeNode }
  | { readonly kind: 'type'; readonly type: ts.Type };

interface WrapperMatch {
  readonly arguments: readonly ts.Type[];
  readonly name: string;
}

interface EntityRegistryIdentity {
  readonly identityField?: string;
}

/*** Resolve canonical Structure collection wrappers, from a checked type or a declared type node, before generic object expansion. */
export function resolveSemanticStructureWrapper(
  input: WrapperInput,
  context: StructureCompilerContext,
  resolveType: ResolveType,
): null | StructureDescriptor {
  const match =
    input.kind === 'type'
      ? resolveWrapperMatch(input.type, context, new Set())
      : resolveWrapperNodeMatch(input.node, context, new Set());
  return match ? buildWrapperDescriptor(match.name, match.arguments, context, resolveType) : null;
}

/*** Follow declared type-reference aliases until a canonical Structure wrapper symbol is reached. */
function resolveWrapperNodeMatch(
  node: ts.TypeNode,
  context: StructureCompilerContext,
  visited: ReadonlySet<ts.Symbol>,
): null | WrapperMatch {
  if (!tsRuntime.isTypeReferenceNode(node)) return null;

  const rawSymbol = context.checker.getSymbolAtLocation(node.typeName);
  if (!rawSymbol) return null;

  const canonicalName = resolveCanonicalWrapperName(rawSymbol, context);
  if (canonicalName) {
    return {
      arguments:
        node.typeArguments?.map((argument) => context.checker.getTypeFromTypeNode(argument)) ?? [],
      name: canonicalName,
    };
  }

  const symbol = resolveAliasedSymbol(rawSymbol, context.checker);
  if (visited.has(symbol)) return null;
  const declaration = symbol.declarations?.find(tsRuntime.isTypeAliasDeclaration);
  if (!declaration) return null;

  const nextVisited = new Set(visited);
  nextVisited.add(symbol);
  return resolveWrapperNodeMatch(declaration.type, context, nextVisited);
}

/*** Follow source wrapper declarations until the exact canonical Structure wrapper is reached. */
function resolveWrapperMatch(
  type: ts.Type,
  context: StructureCompilerContext,
  visited: ReadonlySet<ts.Symbol>,
): null | WrapperMatch {
  const direct = resolveDirectWrapper(type, context);
  if (direct) return direct;

  const symbol = type.aliasSymbol ?? type.getSymbol();
  if (!symbol || visited.has(symbol)) return null;
  const nextVisited = new Set(visited);
  nextVisited.add(symbol);

  const interfaceDeclaration = symbol.declarations?.find(tsRuntime.isInterfaceDeclaration);
  if (interfaceDeclaration) {
    return resolveInterfaceWrapper(interfaceDeclaration, context);
  }

  const declaration = symbol.declarations?.find(tsRuntime.isTypeAliasDeclaration);
  if (!declaration) return null;

  const targetType = context.checker.getTypeFromTypeNode(declaration.type);
  const nested = targetType === type ? null : resolveWrapperMatch(targetType, context, nextVisited);
  if (nested) return nested;

  return tsRuntime.isTypeReferenceNode(declaration.type)
    ? resolveWrapperFromReferenceNode(declaration.type, context)
    : null;
}

/*** Recognize a recursive interface that explicitly extends one canonical collection wrapper. */
function resolveInterfaceWrapper(
  declaration: ts.InterfaceDeclaration,
  context: StructureCompilerContext,
): null | WrapperMatch {
  const bases = declaration.heritageClauses
    ?.filter((clause) => clause.token === tsRuntime.SyntaxKind.ExtendsKeyword)
    .flatMap((clause) => clause.types);
  if (bases?.length !== 1) return null;

  const wrapper = resolveWrapperFromHeritageType(bases[0], context);
  if (!wrapper || declaration.members.length === 0) return wrapper;
  if (wrapper.name !== 'ValueMap') return null;

  return isCanonicalValueMapIndex(declaration.members, wrapper.arguments, context) ? wrapper : null;
}

/*** Check that an explicit recursive ValueMap index retains the canonical readonly string-key/value semantics. */
function isCanonicalValueMapIndex(
  members: ts.NodeArray<ts.TypeElement>,
  arguments_: readonly ts.Type[],
  context: StructureCompilerContext,
): boolean {
  if (members.length !== 1 || arguments_.length !== 2) return false;

  const [index] = members;
  if (!tsRuntime.isIndexSignatureDeclaration(index) || !isReadonlyIndex(index)) return false;

  if (index.parameters.length !== 1) return false;

  const signature = context.checker.getSignatureFromDeclaration(index);
  const value = signature ? context.checker.getReturnTypeOfSignature(signature) : undefined;
  const [canonicalKey, canonicalValue] = arguments_;

  return (
    index.parameters.every((parameter) =>
      isSemanticallyEquivalent(context.checker.getTypeAtLocation(parameter), canonicalKey, context),
    ) && isSemanticallyEquivalent(value, canonicalValue, context)
  );
}

/*** Check whether an index signature retains the immutable map shape. */
function isReadonlyIndex(index: ts.IndexSignatureDeclaration): boolean {
  return (tsRuntime.getCombinedModifierFlags(index) & tsRuntime.ModifierFlags.Readonly) !== 0;
}

/*** Compare two compiler types without discarding a narrower declaration. */
function isSemanticallyEquivalent(
  left: ts.Type | undefined,
  right: ts.Type | undefined,
  context: StructureCompilerContext,
): boolean {
  return (
    !!left &&
    !!right &&
    context.checker.isTypeAssignableTo(left, right) &&
    context.checker.isTypeAssignableTo(right, left)
  );
}

/*** Resolve one source-level type reference against the canonical owner API identity. */
function resolveWrapperFromReferenceNode(
  reference: ts.TypeReferenceNode,
  context: StructureCompilerContext,
): null | WrapperMatch {
  return resolveWrapperFromSymbol(
    context.checker.getSymbolAtLocation(reference.typeName),
    reference.typeArguments,
    context,
  );
}

/*** Resolve one interface heritage type against the canonical Structure wrapper identity. */
function resolveWrapperFromHeritageType(
  reference: ts.ExpressionWithTypeArguments,
  context: StructureCompilerContext,
): null | WrapperMatch {
  return resolveWrapperFromSymbol(
    context.checker.getSymbolAtLocation(reference.expression),
    reference.typeArguments,
    context,
  );
}

/*** Resolve one canonical wrapper symbol and its declared type arguments. */
function resolveWrapperFromSymbol(
  symbol: ts.Symbol | undefined,
  typeArguments: readonly ts.TypeNode[] | undefined,
  context: StructureCompilerContext,
): null | WrapperMatch {
  if (!symbol) return null;

  const name = resolveCanonicalWrapperName(symbol, context);
  if (!name) return null;
  return {
    arguments:
      typeArguments?.map((argument) => context.checker.getTypeFromTypeNode(argument)) ?? [],
    name,
  };
}

/*** Resolve an exact canonical wrapper through package ownership or its public structure import. */
function resolveCanonicalWrapperName(
  rawSymbol: ts.Symbol,
  context: StructureCompilerContext,
): null | string {
  const importedName = resolveStructureImportName(rawSymbol);
  if (importedName && WRAPPER_NAMES.has(importedName)) return importedName;

  const symbol = resolveAliasedSymbol(rawSymbol, context.checker);
  if (resolveStructureSymbolPackage(symbol, context) !== STRUCTURE_PACKAGE_NAME) return null;

  const name = symbol.getName();
  return WRAPPER_NAMES.has(name) ? name : null;
}

/*** Recognize a named type imported from the exact Structure package entrypoint. */
function resolveStructureImportName(symbol: ts.Symbol): null | string {
  for (const declaration of symbol.declarations ?? []) {
    if (!tsRuntime.isImportSpecifier(declaration)) continue;
    const importDeclaration = declaration.parent.parent.parent;
    if (
      !tsRuntime.isImportDeclaration(importDeclaration) ||
      !tsRuntime.isStringLiteral(importDeclaration.moduleSpecifier) ||
      importDeclaration.moduleSpecifier.text !== STRUCTURE_PACKAGE_NAME
    ) {
      continue;
    }
    return (declaration.propertyName ?? declaration.name).text;
  }
  return null;
}

/*** Resolve TypeScript import/re-export alias chains to their final declaration symbol. */
function resolveAliasedSymbol(
  symbol: ts.Symbol,
  checker: ts.TypeChecker,
  visited: ReadonlySet<ts.Symbol> = new Set(),
): ts.Symbol {
  if ((symbol.flags & tsRuntime.SymbolFlags.Alias) === 0 || visited.has(symbol)) return symbol;

  const next = checker.getAliasedSymbol(symbol);
  if (next === symbol || next.getName() === 'unknown') return symbol;

  const nextVisited = new Set(visited);
  nextVisited.add(symbol);
  return resolveAliasedSymbol(next, checker, nextVisited);
}

/*** Match a direct instantiation of one canonical collection wrapper. */
function resolveDirectWrapper(
  type: ts.Type,
  context: StructureCompilerContext,
): null | WrapperMatch {
  const rawSymbol = type.aliasSymbol;
  if (!rawSymbol) return null;

  const name = resolveCanonicalWrapperName(rawSymbol, context);
  return name ? { arguments: type.aliasTypeArguments ?? [], name } : null;
}

/*** Convert one canonical wrapper instantiation to its portable descriptor kind. */
function buildWrapperDescriptor(
  name: string,
  arguments_: readonly ts.Type[],
  context: StructureCompilerContext,
  resolveType: ResolveType,
): StructureDescriptor {
  if (name === 'SerializableSet') {
    return {
      kind: 'set',
      member: resolveType(arguments_.at(0) ?? context.checker.getStringType()),
    };
  }

  const key = arguments_.at(0);
  const value = arguments_.at(1);
  if (!key || !value) throw new Error(`${name} requires key and value type arguments.`);

  if (name === 'ValueMap') {
    return {
      key: resolveType(key),
      kind: 'value-map',
      value: resolveType(value),
    };
  }

  const identity = arguments_.at(2);
  return {
    key: resolveType(key),
    kind: 'entity-registry',
    value: resolveType(value),
    ...resolveIdentityField(identity),
  };
}

/*** Resolve an EntityRegistry identity-field marker from a string literal type argument. */
function resolveIdentityField(type: ts.Type | undefined): EntityRegistryIdentity {
  if (!type || (type.flags & tsRuntime.TypeFlags.Never) !== 0) return {};
  return type.isStringLiteral() ? { identityField: type.value } : {};
}

const STRUCTURE_PACKAGE_NAME = '@ankhorage/structure';

const WRAPPER_NAMES = new Set(['EntityRegistry', 'SerializableSet', 'ValueMap']);
