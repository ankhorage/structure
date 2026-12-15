import { createKnipConfig } from '@ankhorage/devtools/knip';

export default createKnipConfig({
  entry: [
    'src/index.ts',
    'src/compiler.ts',
    'examples/*/index.ts',
    'eslint.config.mjs',
    '.prettierrc.js',
    'paradox.config.json',
  ],
  ignoreBinaries: ['ankh'],
});
