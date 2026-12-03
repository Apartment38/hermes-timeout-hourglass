# Hermes Timeout Hourglass

An animated timer for the Hermes desktop app that appears whenever the agent is
blocked waiting on a human: answering a clarifying question, approving a command,
or entering a password.

![The ring presets, the composer chip and the send button ring, rendered from the real components](docs/preview.png)

The image above is produced by `node scripts/preview.mjs`, which renders the actual
`src/core.js` and `src/ui.js` output into a page. It is not a mockup, and it is not a
screenshot of the app.

## What it shows

Two placements, each switched on and off independently:

| Placement | Where it appears | Default |
|---|---|---|
| Chat chip | A banner strip directly above the message input, in the chat column | on |
| Send ring | A ring drawn around the composer's send button | on |

The ring starts as a **full** circle. As the deadline approaches, its clockwise end
retreats back toward 12 o'clock, so the arc shrinks from the top-left and the last
sliver left sits at the top. The remaining arc is one colour: the colour of the band
the remaining fraction falls into.

| Band | Remaining time | Slot |
|---|---|---|
| 0 | 100% to 75% | 1 |
| 1 | 75% to 50% | 2 |
| 2 | 50% to 25% | 3 |
| 3 | 25% to 0% | 4 |

Colour changes at each threshold cross with a short fade, so the ring steps down
rather than snapping.

### Presets

Each preset writes all four slots. Afterwards every slot stays editable on its own.

| Preset | Slot 1 | Slot 2 | Slot 3 | Slot 4 |
|---|---|---|---|---|
| `solid` | accent | accent | accent | accent |
| `two` | accent | accent | accent | red |
| `three` | green | yellow | yellow | red |
| `four` (default) | accent | green | yellow | red |

A slot holds either a theme token (`accent`, `green`, `yellow`, `red`) or a literal
`#rrggbb`. Tokens resolve to the app's theme variables, so the timer matches whatever
theme is active; a hex value overrides that slot only.

### No deadline

Clarify questions and approvals carry a deadline. When a wait has none, the plugin
does not invent one: the ring stays full with a slow marching dash and the chip shows
**elapsed** time instead of a countdown.

## Install

### From the repository

```bash
hermes plugins install Apartment38/hermes-timeout-hourglass --enable
```

The package lands in `$HERMES_HOME/plugins/hermes-timeout-hourglass/` with `plugin.yaml` and
`desktop/plugin.js`, and `--enable` turns the agent half on. One extra switch is needed:
a package's Desktop half ships opt-in, so enable it once in **Capabilities ▸ Plugins**.
After that the composer picks it up. If it does not, `⌘K` → **Reload desktop plugins**
forces a rescan.

### Updating

```bash
hermes plugins check-updates        # read-only: what has a newer pin upstream
hermes plugins update hermes-timeout-hourglass    # re-clone the repository at its current HEAD
```

The Desktop half is re-copied whenever the package's `plugin.js` changes, so an update
reaches the composer without anyone touching `desktop-plugins/` by hand. `hermes plugins
auto-update` shows or sets unattended updates.

### From a checkout (development)

```bash
./install.sh          # build and install as a standalone desktop plugin
./install.sh --dry    # build only
```

This concatenates `src/` into `desktop/plugin.js` and copies it to
`$HERMES_HOME/desktop-plugins/hermes-timeout-hourglass/plugin.js`. The desktop app watches that
directory and loads new plugins within a few seconds, with hot reload on every later
save. Installed this way it is enabled immediately. If it does not appear, run `⌘K` →
**Reload desktop plugins**.

The script refuses to run while a package install owns the plugin, because that copy is
where upstream updates land. Pass `--force` to shadow it while testing locally, and note
that Electron stops adopting its own copy once the bytes diverge.

### Uninstall

`hermes plugins remove hermes-timeout-hourglass` for the package install. For the checkout install,
turn it off in **Settings → Plugins** and delete
`~/.hermes/desktop-plugins/hermes-timeout-hourglass/`.

## What it touches

Worth knowing before installing, in the terms the catalog asks plugins to disclose:

- **Reads session status through the app's own gateway connection.** Every 3 seconds
  while a chat is focused, it calls `session.active_list` to learn whether that chat's
  turn is waiting on you. This is a local call to the Hermes backend the app is already
  talking to; nothing leaves the machine and no third-party service is contacted.
- **Listens to two gateway events** (`clarify.request`, `approval.request`) and their
  settled counterparts, to get the deadline and the prompt text.
- **Measures the composer's send button** to position the ring around it: one bounding-box
  read, taken while a wait is active. It does not modify, click, restyle or hide any part
  of the app.
- **Stores its own settings** in the app's per-plugin storage (two booleans, a preset
  and four colour slots). No credentials, no other plugin's data, no files.
- **No shell commands, no network fetches, no telemetry, no background processes.**
  Every timer and listener is registered through the plugin context and released when
  the plugin unloads or you disable it.

## Using it

Controls live in **Settings → Plugins → Hermes Timeout Hourglass**: two enable switches, the preset
row, the four colour slots, a live preview ring and a test button. The same actions
are reachable from the command palette, which matters most while a prompt is actually
blocking the composer:

- `Hermes Timeout Hourglass: toggle chat chip`
- `Hermes Timeout Hourglass: toggle send ring`
- `Hermes Timeout Hourglass: preview a 30s wait`

The preview command is the fastest way to see the timer without waiting for a real
prompt.

Settings persist per profile through the plugin's own storage namespace. Defaults:

```json
{
  "enabled": true,
  "chatChip": true,
  "sendRing": true,
  "preset": "four",
  "slots": ["accent", "green", "yellow", "red"],
  "timeoutSec": 600
}
```

## When it counts as waiting

The plugin combines two signals, because not every prompt kind reaches the renderer
the same way.

| `session.active_list` status | What is drawn |
|---|---|
| `waiting` | a gate: the chip counts down and the ring starts full, then fades away counter-clockwise from 12 o'clock, one percent per percent of `timeoutSec`, gone when it elapses |
| `working` | a live turn: both rings spin under a chip reading **Working**, with no deadline and no action needed |
| anything else | nothing |

`working` is not specific to approvals. It is the state of any turn in progress, and it is
the only state an approval ever reports, so the spin is how approvals surface: measured on
2026-12-02, nineteen samples 400 ms apart during a held approval all returned `working`,
and no `approval.request` event was published. The same measurement found no
`clarify.request` while a clarify was open, which is why the gate's deadline comes from
`timeoutSec` rather than from the prompt.

A `clarify.request` or `approval.request` event, if one is ever published, still wins: it
carries the real `timeout_s`, and the matched settled event clears the wait immediately. A
timed wait that expires without a settle stays at empty until the turn moves on, because the
prompt is still on screen at that point.

The matched `clarify.settled` and `approval.settled` events clear a timed wait
immediately. A timed wait that expires without a settle stays at empty until the turn
moves on, which is deliberate: the prompt is still on screen at that point.

Events are scoped to the focused chat, so a background session's prompt does not paint
a timer over the chat you are reading.

## Development

```
plugin.yaml    manifest: name, version, requires_hermes, license (catalog entry point)
desktop/
  plugin.js    the built bundle the Desktop renderer loads
src/core.js    pure logic: bands, presets, colour allowlist, SVG, clock formatting
src/ui.js      presentational components (chip, settings page, send ring)
src/host.js    state machine: events, poll, contributions, toggles, persistence
build.mjs      concatenates the three into the single-file bundle
harness/       stub-loader integration test against a mock plugin context
scripts/       preview.mjs renders the components to HTML
CONTRACT.md    the build spec the modules were written against
```

`src/` files are IIFE modules ending in `export default NAME` so Node can import them
directly in tests. The build strips that line and concatenates, because the app loads
one plain ESM file that may import only `@hermes/plugin-sdk`, `react` and
`react/jsx-runtime`. There is no source map and no compile step at load time, so JSX
syntax in the bundle would be a parse error.

```bash
node --test src/*.test.mjs          # 44 tests: logic, components
node --test harness/integration.test.mjs   # 9 tests: register(), events, toggles
node scripts/preview.mjs            # writes preview.html
```

Both suites run on Node's built-in test runner with no dependencies.

### Tunables

| Value | Where | Meaning |
|---|---|---|
| `rect.height + 6` | `src/ui.js`, `SendRing` | Ring diameter relative to the button, so 3px of clearance on each side |
| `TICK_MS = 250` | `src/host.js` | How often the model is recomputed while a wait is active |
| `POLL_MS = 3000` | `src/host.js` | Fallback poll interval for prompts that publish no event |
| `PREVIEW_MS = 30000` | `src/host.js` | Length of the simulated wait |

The ticker runs only while a wait exists, and every timer and event listener is
registered through the plugin context where the host provides one, so unloading the
plugin leaves nothing running.

## Known limits

- **No in-app visual check during development.** Packaged builds open no DevTools
  protocol port, so the composer's rendered output cannot be inspected from outside.
  Verification ran through the real components rendered to HTML, plus geometry checks,
  which is why `docs/preview.png` exists.
- **The chip is a composer banner, not part of the prompt card.** Plugins have no seam
  into the transcript's clarify card, so the nearest documented surface is the strip
  above the input.
- **An approval looks like any other busy turn.** Approvals report `status: "working"` and
  publish no event, so the rings spin under **Working** exactly as they do while the agent
  is thinking or running a tool. Nothing distinguishes the two.
- **The gate's fade uses the configured duration, not the prompt's own deadline.** No
  plugin-facing RPC exposes `agent.clarify_timeout`, so `timeoutSec` (default 600 s) stands
  in for it. Change it in Settings if the agent value differs.
- **One timer at a time.** Only the focused chat's wait is drawn. A prompt in another
  chat still shows in the sidebar's own status dot, and the timer follows you when you
  switch to that chat.

## License

MIT. See [LICENSE](LICENSE).
