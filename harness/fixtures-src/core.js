// HOST-AGENT FIXTURE — not the real src/core.js.
// A minimal, contract-shaped stand-in so build.mjs --fixtures and the host
// integration test can run before the core agent's file lands. When
// src/core.js exists this file is never read.

const WT_CORE = (() => {
  const TOKENS = ['accent', 'green', 'yellow', 'red'];

  const PRESETS = {
    solid: { label: 'Solid', slots: ['accent', 'accent', 'accent', 'accent'] },
    two: { label: 'Two', slots: ['accent', 'accent', 'accent', 'red'] },
    three: { label: 'Three', slots: ['green', 'yellow', 'yellow', 'red'] },
    four: { label: 'Four', slots: ['accent', 'green', 'yellow', 'red'] },
  };

  const DEFAULT_PRESET = 'four';

  function clamp01(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return 0;
    return Math.max(0, Math.min(1, v));
  }

  function resolveColor(value) {
    if (typeof value === 'string') {
      if (TOKENS.indexOf(value) >= 0) return 'var(--ui-' + value + ')';
      if (/^#[0-9a-f]{6}$/i.test(value)) return value;
    }
    return 'var(--ui-accent)';
  }

  function bandIndex(fraction) {
    const f = clamp01(fraction);
    if (f > 0.75) return 0;
    if (f > 0.5) return 1;
    if (f > 0.25) return 2;
    return 3;
  }

  function slotColor(slots, fraction) {
    const list = Array.isArray(slots) && slots.length === 4 ? slots : PRESETS[DEFAULT_PRESET].slots;
    return list[bandIndex(fraction)];
  }

  function remainingFraction(startedAt, endsAt, nowMs) {
    if (endsAt == null) return null;
    const span = endsAt - startedAt;
    if (!(span > 0)) return 0;
    return clamp01((endsAt - nowMs) / span);
  }

  function formatClock(ms) {
    const total = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const two = (n) => (n < 10 ? '0' + n : String(n));
    return h > 0 ? h + ':' + two(m) + ':' + two(s) : m + ':' + two(s);
  }

  function ringSvg(opts) {
    const o = opts || {};
    const size = Number.isFinite(Number(o.size)) ? Math.max(8, Number(o.size)) : 20;
    const stroke = Number.isFinite(Number(o.stroke)) ? Math.max(1, Number(o.stroke)) : 2;
    const r = Math.max(0, (size - stroke) / 2);
    const color = resolveColor(o.color);
    const track = resolveColor(o.trackColor || 'accent');
    const common = 'fill="none" stroke-width="' + stroke + '"';
    const trackEl =
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" ' + common +
      ' stroke="' + track + '" stroke-opacity="0.15"></circle>';
    if (o.fraction == null) {
      return (
        '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
        trackEl +
        '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" ' + common +
        ' stroke="' + color + '" stroke-linecap="round" stroke-dasharray="30 70"></circle></svg>'
      );
    }
    const C = 2 * Math.PI * r;
    const frac = clamp01(o.fraction);
    return (
      '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
      trackEl +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" ' + common +
      ' stroke="' + color + '" stroke-linecap="round" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"' +
      ' stroke-dasharray="' + (C * frac).toFixed(2) + ' ' + C.toFixed(2) + '"></circle></svg>'
    );
  }

  function chipText(wait, nowMs) {
    const w = wait || {};
    // Same title order as the contract / real core: clarify, approval, generic.
    const titles = { clarify: 'Waiting on you', approval: 'Approval needed', generic: 'Clarify question' };
    const fraction = w.endsAt != null ? remainingFraction(w.startedAt, w.endsAt, nowMs) : null;
    let tone = 'ok';
    if (fraction != null) {
      if (fraction <= 0.25) tone = 'danger';
      else if (fraction <= 0.5) tone = 'warn';
    }
    return {
      title: titles[w.kind] || titles.generic,
      detail: w.reason || '',
      time: w.endsAt != null
        ? formatClock(w.endsAt - nowMs)
        : 'waiting ' + formatClock(nowMs - w.startedAt),
      fraction: fraction,
      tone: tone,
    };
  }

  return {
    PRESETS: PRESETS,
    DEFAULT_PRESET: DEFAULT_PRESET,
    TOKENS: TOKENS,
    bandIndex: bandIndex,
    slotColor: slotColor,
    remainingFraction: remainingFraction,
    formatClock: formatClock,
    ringSvg: ringSvg,
    chipText: chipText,
    resolveColor: resolveColor,
  };
})();

export default WT_CORE;
