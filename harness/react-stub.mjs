// Harness stub for 'react': hooks are inert state holders so components can be
// called as plain functions in tests.

export function useState(initial) {
  let value = typeof initial === 'function' ? initial() : initial;
  return [
    value,
    (next) => {
      value = typeof next === 'function' ? next(value) : next;
    },
  ];
}

export function useRef(initial) {
  return { current: initial === undefined ? null : initial };
}

export function useEffect() {
  return undefined;
}

export function useMemo(fn) {
  return fn();
}

export function useCallback(fn) {
  return fn;
}

export function createElement(type, props, ...children) {
  const p = Object.assign({}, props || {});
  if (children.length === 1) p.children = children[0];
  else if (children.length > 1) p.children = children;
  return { type, props: p, key: p.key === undefined ? null : p.key };
}

export const Fragment = Symbol.for('react.fragment');

export default {
  useState,
  useRef,
  useEffect,
  useMemo,
  useCallback,
  createElement,
  Fragment,
};
