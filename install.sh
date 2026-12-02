#!/usr/bin/env bash
# Developer install: build from this checkout and drop the bundle where the
# Desktop renderer loads it.
#
# For a normal install that receives upstream updates, use the package instead:
#
#   hermes plugins install Apartment38/hermes-timeout-hourglass --enable
#   hermes plugins update hermes-timeout-hourglass
#
#   ./install.sh            build + install as a standalone desktop plugin
#   ./install.sh --dry      build only, do not touch the installed copy
#   ./install.sh --force    overwrite even when a package install owns the folder
#
# Sources live here; the app loads the single concatenated file from
# $HERMES_HOME/desktop-plugins/<id>/plugin.js.
set -euo pipefail

BUILD="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOME_DIR="${HERMES_HOME:-$HOME/.hermes}"
DEST="$HOME_DIR/desktop-plugins/hermes-timeout-hourglass"
PKG="$HOME_DIR/plugins/hermes-timeout-hourglass"

cd "$BUILD"
node build.mjs

if [[ "${1:-}" == "--dry" ]]; then
  echo "dry run: built $(stat -c%s desktop/plugin.js) bytes, not installed"
  exit 0
fi

# A package install owns ~/.hermes/plugins/hermes-timeout-hourglass and is where upstream
# updates land. Writing a hand-built bundle into the desktop copy used to shadow
# it silently: the two files drifted, Electron stopped recognising its own copy,
# and updates never reached the UI.
if [[ -e "$PKG/.git" && "${1:-}" != "--force" ]]; then
  cat >&2 <<'EOF'
refusing to overwrite: a package install owns this plugin.

  ~/.hermes/plugins/hermes-timeout-hourglass   <- installed from git, receives updates
  ~/.hermes/desktop-plugins/...  <- where the app loads the Desktop half from

Run `hermes plugins update hermes-timeout-hourglass` for a normal update, or rerun this with
--force to shadow the package with a build from this checkout.
EOF
  exit 1
fi

mkdir -p "$DEST"
install -m 0644 desktop/plugin.js "$DEST/plugin.js"
echo "installed: $DEST/plugin.js ($(stat -c%s "$DEST/plugin.js") bytes)"
