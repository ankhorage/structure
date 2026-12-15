import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

import type ts from 'typescript';

import type {
  StructureCompilerArtifact,
  StructureCompilerContext,
  StructureCompilerOptions,
} from '../../types/compiler.js';
import { isStructureDescriptorDocument } from '../descriptor/isStructureDescriptorDocument.js';

import { resolveSemanticStructureWrapper } from './utils/resolveSemanticStructureWrapper.js';
import { resolveStructureType } from './utils/resolveStructureType.js';
import { tsRuntime } from './utils/typescriptRuntime.js';

/*** Compile explicit public TypeScript type roots into one deterministic descriptor document and fingerprint. */
export function compileStructure(options: StructureCompilerOptions): StructureCompilerArtifact {
  const { program, checker } = createCompiler(options);
  assertProgramDiagnostics(program, options.directory);

  const context: StructureCompilerContext = {
    checker,
    program,
    targetDirectory: options.directory,
    packageName: options.packageName,
    definitions: new Map(),
    definitionSymbols: new Map(),
    resolving: new Set(),
  };

  const roots = resolveRoots(options, context);
  const document = {
    protocolVersion: 1,
    packageName: options.packageName,
    packageVersion: options.packageVersion,
    roots,
    descriptors: Object.fromEntries(
      [...context.definitions.entries()].sort(([left], [right]) => left.localeCompare(right)),
    ),
  } as const;

  if (!isStructureDescriptorDocument(document)) {
    throw new Error('Compiled structure document failed canonical descriptor validation.');
  }

  const compilerVersion = tsRuntime.version;
  const fingerprintSource = JSON.stringify({ compilerVersion, document });
  return {
    compilerVersion,
    document,
    fingerprint: `sha256:${createHash('sha256').update(fingerprintSource).digest('hex')}`,
  };
}

/*** Build a TypeScript program containing the target project plus every explicit structure root source. */
function createCompiler(options: StructureCompilerOptions): {
  readonly checker: ts.TypeChecker;
  readonly program: ts.Program;
} {
  const configPath = tsRuntime.findConfigFile(
    options.directory,
    (fileName) => tsRuntime.sys.fileExists(fileName),
    'tsconfig.json',
  );
  if (!configPath) throw new Error('Structure compilation requires a project tsconfig.json.');

  const loaded = tsRuntime.readConfigFile(configPath, (fileName) =>
    tsRuntime.sys.readFile(fileName),
  );
  if (loaded.error) throw new Error(formatDiagnostic(loaded.error, options.directory));

  const parsed = tsRuntime.parseJsonConfigFileContent(
    loaded.config,
    tsRuntime.sys,
    options.directory,
  );
  const rootSources = Object.values(options.roots).map((root) =>
    resolve(options.directory, root.source),
  );
  const rootNames = [...new Set([...parsed.fileNames, ...rootSources])].sort();
  const program = tsRuntime.createProgram({ rootNames, options: parsed.options });
  return { program, checker: program.getTypeChecker() };
}

/*** Fail closed when target compilation contains an error diagnostic. */
function assertProgramDiagnostics(program: ts.Program, directory: string): void {
  const errors = tsRuntime
    .getPreEmitDiagnostics(program)
    .filter((diagnostic) => diagnostic.category === tsRuntime.DiagnosticCategory.Error);
  if (errors.length === 0) return;

  throw new Error(
    errors
      .slice(0, 10)
      .map((diagnostic) => formatDiagnostic(diagnostic, directory))
      .join('\n'),
  );
}

/*** Resolve every opted-in export to a stable local descriptor definition. */
function resolveRoots(
  options: StructureCompilerOptions,
  context: StructureCompilerContext,
): Readonly<Record<string, string>> {
  return Object.fromEntries(
    Object.entries(options.roots)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([rootName, root]) => [rootName, resolveRoot(rootName, root, context)]),
  );
}

/*** Resolve one configured public export and materialize its root definition. */
function resolveRoot(
  rootName: string,
  root: StructureCompilerOptions['roots'][string],
  context: StructureCompilerContext,
): string {
  const sourcePath = resolve(context.targetDirectory, root.source);
  const sourceFile = context.program.getSourceFile(sourcePath);
  if (!sourceFile) {
    throw new Error(`Structure root "${rootName}" source is not part of the TypeScript program.`);
  }
  const moduleSymbol = context.checker.getSymbolAtLocation(sourceFile);
  if (!moduleSymbol) {
    throw new Error(`Structure root "${rootName}" source has no module symbol.`);
  }

  const exported = context.checker
    .getExportsOfModule(moduleSymbol)
    .find((symbol) => symbol.getName() === root.export);
  if (!exported) {
    throw new Error(`Structure root "${rootName}" cannot find exported type "${root.export}".`);
  }

  const symbol =
    (exported.flags & tsRuntime.SymbolFlags.Alias) !== 0
      ? context.checker.getAliasedSymbol(exported)
      : exported;
  const id = symbol.getName();
  materializeRootDefinition(id, symbol, context);
  return id;
}

/*** Materialize a configured root inline while nested named types remain references. */
function materializeRootDefinition(
  id: string,
  symbol: ts.Symbol,
  context: StructureCompilerContext,
): void {
  const previous = context.definitionSymbols.get(id);
  if (previous && previous !== symbol) {
    throw new Error(`Duplicate structural descriptor id "${id}".`);
  }
  if (context.definitions.has(id)) return;

  const type = context.checker.getDeclaredTypeOfSymbol(symbol);
  const aliasDeclaration = symbol.declarations?.find(tsRuntime.isTypeAliasDeclaration);
  const declaredDescriptor = aliasDeclaration
    ? resolveSemanticStructureWrapper(
        { kind: 'node', node: aliasDeclaration.type },
        context,
        (value) => resolveStructureType(value, context),
      )
    : null;

  context.definitionSymbols.set(id, symbol);
  context.resolving.add(id);
  context.definitions.set(id, {
    id,
    descriptor: declaredDescriptor ?? resolveStructureType(type, context, symbol),
  });
  context.resolving.delete(id);
}

/*** Render one compiler diagnostic without leaking absolute source paths. */
function formatDiagnostic(diagnostic: ts.Diagnostic, directory: string): string {
  const message = tsRuntime.flattenDiagnosticMessageText(diagnostic.messageText, '\n');
  if (!diagnostic.file) return message;

  const relative = diagnostic.file.fileName.startsWith(directory)
    ? diagnostic.file.fileName.slice(directory.length).replace(/^[/\\]+/u, '')
    : diagnostic.file.fileName.split(/[/\\]/u).at(-1);
  return relative ? `${relative}: ${message}` : message;
}
