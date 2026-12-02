// Resolve hook installed with module.register('./hooks.mjs', import.meta.url).
// Maps the three specifiers the plugin bundle is allowed to import onto local stubs.

import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

const MAP = new Map([
  ['@hermes/plugin-sdk', join(HERE, 'sdk-stub.mjs')],
  ['react', join(HERE, 'react-stub.mjs')],
  ['react/jsx-runtime', join(HERE, 'jsx-runtime-stub.mjs')],
]);

export async function resolve(specifier, context, nextResolve) {
  const target = MAP.get(specifier);
  if (target) return { url: pathToFileURL(target).href, shortCircuit: true };
  return nextResolve(specifier, context);
}

export default { resolve };
