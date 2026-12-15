import { createRequire } from 'node:module';

import type ts from 'typescript';

type TypeScriptModule = typeof ts;

const requireModule = createRequire(import.meta.url);
let loaded: TypeScriptModule | undefined;

function loadTypeScript(): TypeScriptModule {
  if (loaded) return loaded;
  try {
    loaded = requireModule('typescript') as TypeScriptModule;
  } catch (error) {
    throw new Error(
      'The @ankhorage/structure/compiler entrypoint requires the optional "typescript" peer dependency. Install typescript to compile structures.',
      { cause: error },
    );
  }
  return loaded;
}

/*** Resolve the optional TypeScript peer on first use so importing the compiler entrypoint never requires it. */
export const tsRuntime: TypeScriptModule = new Proxy({} as TypeScriptModule, {
  get: (_target, property) => Reflect.get(loadTypeScript(), property) as unknown,
});
