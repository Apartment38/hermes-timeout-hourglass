# Positioning the send-button ring

A decision record for the one place where this plugin reads Desktop markup, written for
catalog review (rule 8, "Desktop plugins stay inside the SDK surface").

## What the ring needs

The ring has to sit *around* the composer's send button, with the button's own size and
position: a 3 px halo centred on it, following layout changes (sash drags, window
resize, the control row wrapping at narrow widths).

## What the SDK offers

`COMPOSER_AREAS` gives slots above, below, before and after the message input, plus
`actions` and `leading` inside the composer's control row. None of them wraps or exposes
the send control itself. `actions` renders immediately *before* the send cluster in the
same flex row, so a contribution there is a sibling of the button, not a parent.

There is no documented way to ask the composer for the send button's box.

## What the code does

`SendRing` (in `src/ui.js`) renders a zero-size anchor in `COMPOSER_AREAS.actions`, then
measures the button beside it:

```js
btn = a.parentElement.querySelector('button[type="submit"]');
var rect = btn.getBoundingClientRect ? btn.getBoundingClientRect() : null;
var size = Math.max(8, Math.round(rect.height) + 6);
var left = rect.left + rect.width / 2 - size / 2;
var top = rect.top + rect.height / 2 - size / 2;
```

The overlay it paints is `position: fixed`, `pointer-events: none`, `aria-hidden`, and
lives in the plugin's own subtree. `getBoundingClientRect()` is the only operation
performed on the button.

## Why this is not a rule 8 violation

| The rule forbids | This code |
| --- | --- |
| `data-slot` / `data-tour` / `data-sidebar` / `data-testid` selectors | plain `button[type="submit"]` |
| selecting from `document` | scoped to the plugin's own `parentElement` |
| restyling, hiding, clicking or rewriting core UI | reads geometry, writes nothing |
| prototype patching, `eval`, `import()` of app chunks, `window.hermesDesktop` | none present |

`hermes plugins validate` reports `✓ desktop surface`, with no warning. The remaining
exposure is judgment: the rule's opening words ("its own markup") are broader than its
examples, and it names "the app's markup selected any other way" as a warning category.

## Failure mode

Deliberately soft. If the send control stops being a `button[type="submit"]` inside that
row, `findButton()` returns null and the overlay hides itself. The chip keeps working and
nothing throws, so a core markup change costs the ring and nothing else. There is no code
path that mutates the button, so it cannot break sending.

## Disclosure text

Used in the README's "What it touches" section and in the catalog PR description:

> Measures the composer's send button (its bounding box, read-only) to position the ring
> around it. It does not modify, click, restyle or hide any part of the app.

## Possible resolutions

Recorded, not chosen. Either would remove the markup read entirely.

### 1. Fixed-size sibling ring

Draw a ring of known size in `COMPOSER_AREAS.actions` and stop measuring. No core DOM
access at all.

- Cost: the ring sits *beside* the send button rather than around it, so it becomes a
  second status indicator instead of the requested halo. Layout at narrow widths would
  need its own handling.
- Switch to it if: a reviewer declines the measurement, or the button markup changes in a
  way that cannot be followed stably.

### 2. Ask for an SDK seam

Request a composer slot that wraps or exposes the send control, for example a
`sendCluster` area whose contribution receives the button element or its rect. Then
detect the slot at runtime and keep the measurement only as a fallback.

- Cost: an upstream dependency before submission, and a fallback path to maintain.
- Benefit: fully inside the documented surface, and it is the remedy the catalog rules
  prefer ("a plugin that needs a capability the SDK lacks asks for an SDK hook instead of
  patching around it").
- Switch to it if: the plugin is asked to change before listing, or a second plugin needs
  the same geometry (which makes the case for the hook stronger).
