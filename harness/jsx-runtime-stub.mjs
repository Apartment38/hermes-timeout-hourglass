// Harness stub for 'react/jsx-runtime' — returns a plain descriptor tree.

export function jsx(type, props, key) {
  const p = props || {};
  return { type, props: p, key: key === undefined ? null : key };
}

export const jsxs = jsx;

export const Fragment = Symbol.for('react.fragment');

export default { jsx, jsxs, Fragment };
