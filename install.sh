#!/usr/bin/env bash
# Build and install the Hermes Hourglass (wait-timer) desktop plugin.
#
#   ./install.sh          build + install into the active profile
#   ./install.sh --dry    build only, do not touch the installed copy
#
# Sources live here; the app loads the single concatenated file from
# $HERMES_HOME/desktop-plugins/<id>/plugin.js.
set -euo pipefail

BUILD="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOME_DIR="${HERMES_HOME:-$HOME/.hermes}"
DEST="$HOME_DIR/desktop-plugins/wait-timer"

cd "$BUILD"
node build.mjs

if [[ "${1:-}" == "--dry" ]]; then
  echo "dry run: built $(stat -c%s desktop/plugin.js) bytes, not installed"
  exit 0
fi

mkdir -p "$DEST"
install -m 0644 desktop/plugin.js "$DEST/plugin.js"
echo "installed: $DEST/plugin.js ($(stat -c%s "$DEST/plugin.js") bytes)"
