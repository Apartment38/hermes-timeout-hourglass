/*
 * UI contract tests for the Hermes Timeout Hourglass desktop plugin.
 *
 * Runs under plain `node --test` — no DOM, no React, no packages. `jsx` is a
 * stub that returns `{ type, props }`, and the hooks are inert. CORE is a stub
 * that mirrors the real guard semantics (resolveColor only accepts a token or
 * /^#[0-9a-f]{6}$/i), which is what makes the "raw slot value into ringSvg"
 * plumbing testable.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import WT_UI from './ui.js';

/* ------------------------------------------------------------------ stubs */

const HEX_RE = /^#[0-9a-f]{6}$/i;
const TOKENS = ['accent', 'green', 'yellow', 'red'];

function jsx(type, props) {
  return { type, props: props || {} };
}

const hookCalls = { useState: 0, useRef: 0, useEffect: 0, useMemo: 0 };

const hooks = {
  useState(initial) {
    hookCalls.useState += 1;
    return [initial, function noopSetState() {}];
  },
  useRef(initial) {
    hookCalls.useRef += 1;
    return { current: initial === undefined ? null : initial };
  },
  useEffect() {
    hookCalls.useEffect += 1;
  },
  useMemo(fn) {
    hookCalls.useMemo += 1;
    return fn();
  }
};

function resolveColor(value) {
  const v = value === null || value === undefined ? '' : String(value);
  if (TOKENS.indexOf(v) !== -1) return 'var(--ui-' + v + ')';
  if (HEX_RE.test(v)) return v.toLowerCase();
  return 'var(--ui-accent)';
}

function bandIndex(fraction) {
  const f = Math.min(1, Math.max(0, Number(fraction)));
  if (f > 0.75) return 0;
  if (f > 0.5) return 1;
  if (f > 0.25) return 2;
  return 3;
}

const CORE = {
  TOKENS,
  DEFAULT_PRESET: 'four',
  PRESETS: {
    solid: { label: 'Solid', slots: ['accent', 'accent', 'accent', 'accent'] },
    two: { label: 'Two', slots: ['accent', 'accent', 'accent', 'red'] },
    three: { label: 'Three', slots: ['green', 'yellow', 'yellow', 'red'] },
    four: { label: 'Four', slots: ['accent', 'green', 'yellow', 'red'] }
  },
  resolveColor,
  bandIndex,
  slotColor(slots, fraction) {
    return slots[bandIndex(fraction)];
  },
  ringSvg(opts) {
    const o = opts || {};
    const size = Number(o.size) || 16;
    const stroke = Number(o.stroke) || 2;
    const r = (size - stroke) / 2;
    const color = resolveColor(o.color);
    const frac = o.fraction === null || o.fraction === undefined ? null : Math.min(1, Math.max(0, Number(o.fraction)));
    // Deliberately echoes the resolved colour so tests can prove the guard ran.
    return (
      '<svg viewBox="0 0 ' + size + ' ' + size + '" data-size="' + size + '" data-fraction="' +
      (frac === null ? 'indeterminate' : String(frac)) + '" data-animate="' + (o.animate === false ? '0' : '1') + '">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r +
      '" fill="none" stroke="' + color + '" stroke-width="' + stroke + '" />' +
      '</svg>'
    );
  },
  chipText(wait, nowMs) {
    return {
      title: wait && wait.kind === 'approval' ? 'Approval needed' : 'Waiting on you',
      detail: (wait && wait.reason) || '',
      time: '0:42',
      fraction: 0.25,
      tone: 'danger'
    };
  }
};

function makeUI(extra) {
  return WT_UI.create(Object.assign({ jsx, CORE }, hooks, extra || {}));
}

/* ------------------------------------------------------------- tree helpers */

function isElement(node) {
  return !!node && typeof node === 'object' && !Array.isArray(node) && 'props' in node;
}

/** Depth-first walk over children; returns every node matching `pred`. */
function findAll(node, pred, out) {
  const acc = out || [];
  if (node === null || node === undefined || typeof node === 'boolean') return acc;
  if (Array.isArray(node)) {
    for (const child of node) findAll(child, pred, acc);
    return acc;
  }
  if (typeof node !== 'object') return acc;
  if (pred(node)) acc.push(node);
  if (node.props && node.props.children !== undefined) findAll(node.props.children, pred, acc);
  return acc;
}

function allText(node) {
  let text = '';
  const visit = (n) => {
    if (n === null || n === undefined || typeof n === 'boolean') return;
    if (typeof n === 'string' || typeof n === 'number') { text += String(n); return; }
    if (Array.isArray(n)) { n.forEach(visit); return; }
    if (n.properties) { visit(n.properties.children); return; }
    if (n.props) visit(n.props.children);
  };
  visit(node);
  return text;
}

function byType(type) {
  return (n) => isElement(n) && n.type === type;
}

/* ------------------------------------------------------------------ tests */

test('SettingsPage: two enable switches', () => {
  const ui = makeUI();
  const tree = ui.SettingsPage({ settings: {}, setSettings() {} });
  const switches = findAll(tree, (n) => isElement(n) && n.props.role === 'switch');
  assert.equal(switches.length, 2, 'expected exactly two switches');
  const ids = switches.map((s) => s.props['data-wt-switch']).sort();
  assert.deepEqual(ids, ['chatChip', 'sendRing']);
  for (const s of switches) {
    assert.equal(s.type, 'button');
    assert.equal(s.props['aria-checked'], true, 'placements default ON');
  }
});

test('SettingsPage: four presets with the contract slot tables', () => {
  const ui = makeUI();
  const calls = [];
  const tree = ui.SettingsPage({ settings: {}, setSettings: (s) => calls.push(s) });
  const buttons = findAll(tree, (n) => isElement(n) && n.props['data-wt-preset'] !== undefined);
  assert.equal(buttons.length, 4);
  assert.deepEqual(buttons.map((b) => b.props['data-wt-preset']), ['solid', 'two', 'three', 'four']);
  assert.deepEqual(buttons.map((b) => allText(b)), ['Solid', 'Two', 'Three', 'Four']);

  buttons[2].props.onClick();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].preset, 'three');
  assert.deepEqual(calls[0].slots, ['green', 'yellow', 'yellow', 'red']);

  buttons[0].props.onClick();
  assert.deepEqual(calls[1].slots, ['accent', 'accent', 'accent', 'accent']);
});

test('SettingsPage: four colour inputs with band labels, token selects and hex binding', () => {
  const ui = makeUI();
  const settings = {
    slots: ['accent', '#00ff88', 'yellow', 'red'],
    preset: 'four',
    chatChip: true,
    sendRing: true
  };
  const tree = ui.SettingsPage({ settings, setSettings() {} });

  const colorInputs = findAll(tree, (n) => byType('input')(n) && n.props.type === 'color');
  assert.equal(colorInputs.length, 4, 'expected four <input type="color">');
  assert.deepEqual(colorInputs.map((i) => i.props['data-wt-hex']), [0, 1, 2, 3]);
  // Token slot -> control placeholder; hex slot -> the actual hex.
  assert.equal(colorInputs[0].props.value, '#808080');
  assert.equal(colorInputs[1].props.value, '#00ff88');
  for (const input of colorInputs) assert.equal(input.type, 'input');

  const selects = findAll(tree, byType('select'));
  assert.equal(selects.length, 4);
  for (const sel of selects) {
    const values = findAll(sel, byType('option')).map((o) => o.props.value);
    TOKENS.forEach((t) => assert.ok(values.indexOf(t) !== -1, 'select exposes token ' + t));
  }

  const text = allText(tree);
  ['100-75%', '75-50%', '50-25%', '25-0%'].forEach((label) => {
    assert.ok(text.indexOf(label) !== -1, 'band label ' + label + ' present');
  });

  const test30 = findAll(tree, (n) => isElement(n) && n.props['data-wt-test'] !== undefined);
  assert.equal(test30.length, 1);
  assert.equal(allText(test30[0]), 'Test 30s wait');
});

test('SettingsPage: slot edits and switch toggles write through setSettings', () => {
  const ui = makeUI();
  const calls = [];
  const settings = { slots: ['accent', 'green', 'yellow', 'red'], preset: 'four', chatChip: true, sendRing: true };
  const tree = ui.SettingsPage({ settings, setSettings: (s) => calls.push(s) });

  const selects = findAll(tree, byType('select'));
  selects[2].props.onChange({ target: { value: 'red' } });
  assert.deepEqual(calls[0].slots, ['accent', 'green', 'red', 'red']);

  const colorInputs = findAll(tree, (n) => byType('input')(n) && n.props.type === 'color');
  colorInputs[0].props.onChange({ target: { value: '#123456' } });
  assert.deepEqual(calls[1].slots, ['#123456', 'green', 'yellow', 'red']);

  const switchOn = findAll(tree, (n) => isElement(n) && n.props['data-wt-switch'] === 'sendRing')[0];
  switchOn.props.onClick();
  assert.equal(calls[2].sendRing, false);
  // untouched keys survive the patch
  assert.deepEqual(calls[2].slots, ['accent', 'green', 'yellow', 'red']);
  assert.equal(calls[2].chatChip, true);
});

test('SettingsPage: live 48px preview ring and Test 30s wait hook', () => {
  const ui = makeUI();
  let tested = 0;
  const settings = { slots: ['accent', 'green', 'yellow', 'red'], preset: 'four', onTest: () => { tested += 1; } };
  const tree = ui.SettingsPage({ settings, setSettings() {} });

  const preview = findAll(tree, (n) => isElement(n) && n.props['data-wt-preview'] === true);
  assert.equal(preview.length, 1);
  const html = preview[0].props.children[0].props.dangerouslySetInnerHTML.__html;
  assert.ok(html.indexOf('<svg') === 0, 'preview ring is mounted as markup');
  assert.match(html, /data-size="48"/);
  assert.equal(preview[0].props.children[0].props.style.width, '48px');

  const test30 = findAll(tree, (n) => isElement(n) && n.props['data-wt-test'] !== undefined)[0];
  test30.props.onClick();
  assert.equal(tested, 1);
  assert.doesNotThrow(() => test30.props.onClick({ type: 'click' }));
  assert.equal(tested, 2);
});

test('SettingsPage: hostile slot value never reaches markup', () => {
  const ui = makeUI();
  const settings = { slots: ['<img src=x onerror=alert(1)>', 'green', 'yellow', 'red'] };
  const tree = ui.SettingsPage({ settings, setSettings() {} });
  const serialized = JSON.stringify(tree);
  assert.equal(serialized.indexOf('onerror'), -1, 'no injected handler survives');
  assert.equal(serialized.indexOf('<img'), -1, 'no injected tag survives');
  assert.ok(serialized.indexOf('var(--ui-accent)') !== -1, 'bad value falls back to accent');

  const html = findAll(tree, (n) => isElement(n) && n.props['data-wt-preview'] === true)[0]
    .props.children[0].props.dangerouslySetInnerHTML.__html;
  assert.equal(html.indexOf('onerror'), -1);
  assert.equal(html.indexOf('<img'), -1);
  // Preview sits at 62% -> band 1 (75-50%) -> the untouched 'green' slot.
  assert.ok(html.indexOf('var(--ui-green)') !== -1);
});

test('ChatChip: time, truncated detail, tone dot, dismiss', () => {
  const ui = makeUI();
  let dismissed = 0;
  const model = {
    title: 'Approval needed',
    detail: 'run npm publish --access public',
    time: '0:42',
    fraction: 0.5,
    tone: 'warn',
    slots: ['accent', 'green', 'yellow', 'red'],
    onDismiss: () => { dismissed += 1; }
  };
  const tree = ui.ChatChip({ model });

  assert.equal(tree.props['data-wt-chip'], 'hermes-timeout-hourglass');
  assert.equal(tree.props.style.display, 'flex');
  assert.equal(tree.props.style.overflow, 'hidden');
  const text = allText(tree);
  assert.ok(text.indexOf('0:42') !== -1, 'mono time string rendered');
  assert.ok(text.indexOf('Approval needed') !== -1);
  assert.ok(text.indexOf('run npm publish --access public') !== -1);

  const detail = findAll(tree, (n) => isElement(n) && n.props['data-wt-detail'] === true)[0];
  assert.equal(detail.props.style.overflow, 'hidden');
  assert.equal(detail.props.style.textOverflow, 'ellipsis');
  assert.equal(detail.props.style.whiteSpace, 'nowrap');
  assert.equal(detail.props.style.minWidth, 0);
  assert.equal(detail.props.style.flex, '1 1 auto');

  const dot = findAll(tree, (n) => isElement(n) && n.props['data-wt-tone'] === 'warn')[0];
  assert.equal(dot.props.style.background, 'var(--ui-yellow)');

  const dismiss = findAll(tree, (n) => isElement(n) && n.props['data-wt-dismiss'] === true)[0];
  assert.equal(allText(dismiss), '\u00d7');
  dismiss.props.onClick({});
  assert.equal(dismissed, 1);
});

test('ChatChip: no raw hex in props; band colour actually reaches the ring', () => {
  const ui = makeUI();
  const tree = ui.ChatChip({
    model: { title: 'Waiting on you', detail: 'pick a file', time: '1:05', fraction: 0.5, tone: 'warn', slots: ['accent', 'green', 'yellow', 'red'] }
  });
  const serialized = JSON.stringify(tree.props);
  assert.equal(HEX_RE.test(serialized), false, 'no literal hex colour in chip props');

  const ring = findAll(tree, (n) => isElement(n) && n.props['data-wt-ring'] === true)[0];
  const html = ring.props.dangerouslySetInnerHTML.__html;
  assert.match(html, /data-size="18"/, 'mini ring is 18px');
  assert.ok(html.indexOf('var(--ui-yellow)') !== -1, 'band 2 colour resolved inside ringSvg');
});

test('ChatChip: honours the host model shape (model.color, no slots)', () => {
  const ui = makeUI();
  // This is exactly what host.buildModel() produces.
  const model = {
    title: 'Waiting on you',
    detail: 'password prompt',
    time: 'waiting 0:07',
    fraction: 0.9,
    tone: 'ok',
    kind: 'generic',
    startedAt: 0,
    endsAt: null,
    reason: '',
    color: 'red',
    source: 'poll',
    onDismiss: () => {}
  };
  const tree = ui.ChatChip({ model });
  const ring = findAll(tree, (n) => isElement(n) && n.props['data-wt-ring'] === true)[0];
  const html = ring.props.dangerouslySetInnerHTML.__html;
  assert.ok(html.indexOf('var(--ui-red)') !== -1, 'host-supplied band colour wins over defaults');
  assert.equal(JSON.stringify(tree.props).indexOf('#'), -1, 'still no literal hex');
});

test('SettingsPage: Test button drives the host preview hook', () => {
  const ui = makeUI();
  const seen = [];
  const tree = ui.SettingsPage({
    settings: { slots: ['accent', 'green', 'yellow', 'red'] },
    setSettings() {},
    preview: (seconds) => seen.push(seconds)
  });
  const test30 = findAll(tree, (n) => isElement(n) && n.props['data-wt-test'] !== undefined)[0];
  test30.props.onClick();
  assert.deepEqual(seen, [30], 'preview(30) is called');
});

test('ChatChip: null model renders nothing', () => {
  const ui = makeUI();
  assert.equal(ui.ChatChip({ model: null }), null);
  assert.equal(ui.ChatChip({}), null);
});

test('SendRing: returns nothing without a model or without a document', () => {
  const ui = makeUI();
  assert.equal(ui.SendRing({ model: null }), null);
  // Node has no `document`; the contract requires an empty render there too.
  assert.equal(typeof document, 'undefined');
  assert.equal(ui.SendRing({ model: { fraction: 0.8, slots: ['accent', 'green', 'yellow', 'red'] } }), null);
});

test('STYLE: mounts the march keyframes and the slow stroke transition', () => {
  const ui = makeUI();
  const style = ui.STYLE();
  assert.equal(style.type, 'style');
  const css = style.props.dangerouslySetInnerHTML.__html;
  assert.ok(css.indexOf('@keyframes wt-march') !== -1, 'keyframe name present');
  assert.ok(css.indexOf('transition: stroke 600ms ease') !== -1, 'stroke transition present');
  assert.match(css, /prefers-reduced-motion/);
});

test('SendRing: measures the submit button, paints a ring anchored to itself, cleans up', () => {
  // Minimal fake DOM. ref #1 = anchor, #2 = overlay, #3 = live values; the
  // stub useRef seeds them in call order so the effect sees a mounted anchor.
  const overlay = { style: {}, innerHTML: '' };
  const button = Object.freeze({
    getBoundingClientRect: () => ({ left: 100, top: 200, width: 30, height: 30 })
  });
  const anchor = {
    // The overlay is positioned relative to this anchor, so the fake needs a rect.
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
    parentElement: { querySelector: (sel) => (sel === 'button[type="submit"]' ? button : null) }
  };

  const refs = [];
  let effectRun = null;
  let cleanup = null;
  let scheduled = null;
  const listeners = [];
  let observed = null;

  const fakeWindow = {
    requestAnimationFrame(fn) { scheduled = fn; return 7; },
    cancelAnimationFrame() {},
    addEventListener(type) { listeners.push(type); },
    removeEventListener() {},
    ResizeObserver: function ResizeObserver(cb) { this.cb = cb; this.observe = (el) => { observed = el; }; this.disconnect = () => { observed = null; }; }
  };

  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  globalThis.window = fakeWindow;
  globalThis.document = {};

  const ui = WT_UI.create({
    jsx,
    CORE,
    useRef(initial) {
      const ref = { current: refs.length === 0 ? anchor : (refs.length === 1 ? overlay : (initial === undefined ? null : initial)) };
      refs.push(ref);
      return ref;
    },
    useEffect(fn) { effectRun = fn; cleanup = fn(); },
    useState: (v) => [v, () => {}],
    useMemo: (fn) => fn()
  });

  try {
    const tree = ui.SendRing({ model: { fraction: 0.5, slots: ['accent', 'green', 'yellow', 'red'] } });
    assert.ok(tree);
    assert.equal(typeof effectRun, 'function', 'effect mounted');
    assert.equal(observed, anchor, 'ResizeObserver watches the anchor');
    assert.equal(scheduled !== null, true, 'rAF loop started');

    // First tick measures and paints: size = button height + 6.
    scheduled(1000);
    assert.ok(overlay.innerHTML.indexOf('<svg') === 0, 'ring markup written into the overlay');
    assert.match(overlay.innerHTML, /data-size="36"/);
    assert.equal(overlay.style.width, '36px');
    assert.equal(overlay.style.height, '36px');
    assert.equal(overlay.style.opacity, '1');
    assert.equal(overlay.style.transform, 'translate(97px,197px)');
    assert.equal(overlay.style.position, undefined, 'position comes from the React style prop, not mutation');

    // Throttled to ~10fps: a tick 20ms later must not repaint.
    overlay.innerHTML = 'sentinel';
    scheduled(1020);
    assert.equal(overlay.innerHTML, 'sentinel', 'paint is throttled to ~10fps');

    // Button gone -> nothing visible.
    const goneAnchor = {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
      parentElement: { querySelector: () => null }
    };
    refs[0].current = goneAnchor;
    scheduled(2000);
    assert.equal(overlay.style.opacity, '0');
    assert.equal(overlay.innerHTML, '');

    cleanup();
    assert.equal(observed, null, 'ResizeObserver disconnected');
  } finally {
    if (prevWindow === undefined) delete globalThis.window; else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document; else globalThis.document = prevDocument;
  }
});

test('hooks are only the injected ones (no react import, components are plain functions)', () => {
  const ui = makeUI();
  assert.equal(typeof ui.SettingsPage, 'function');
  assert.equal(typeof ui.ChatChip, 'function');
  assert.equal(typeof ui.SendRing, 'function');
  assert.equal(typeof ui.STYLE, 'function');
  // SettingsPage + ChatChip are pure: no hook usage at all.
  const before = Object.assign({}, hookCalls);
  ui.SettingsPage({ settings: {}, setSettings() {} });
  ui.ChatChip({ model: { time: '0:10', fraction: 0.9 } });
  assert.deepEqual(hookCalls, before);

  const withDocument = makeUI({
    useState: (v) => [v, () => {}],
    useRef: (v) => ({ current: v === undefined ? null : v }),
    useEffect: (fn) => { assert.equal(typeof fn, 'function'); }
  });
  const globalDoc = globalThis.document;
  globalThis.document = { querySelector() { return null; } };
  try {
    const tree = withDocument.SendRing({ model: { fraction: 0.4, slots: ['accent', 'green', 'yellow', 'red'] } });
    assert.ok(tree, 'anchor renders when a document exists');
    assert.equal(tree.type, 'span');
    assert.equal(tree.props['data-wt-anchor'], 'hermes-timeout-hourglass');
    const overlay = tree.props.children;
    assert.equal(overlay.props.style.position, 'absolute');
    assert.equal(overlay.props.style.pointerEvents, 'none');
    assert.ok(overlay.props.style.zIndex > 0 && overlay.props.style.zIndex < 10, 'modest z-index');
    assert.equal(typeof overlay.props.ref, 'object', 'overlay ref for imperative painting');
  } finally {
    if (globalDoc === undefined) delete globalThis.document;
    else globalThis.document = globalDoc;
  }
});
