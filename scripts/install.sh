#!/bin/sh
set -eu

repo="$(cd "$(dirname "$0")/.." && pwd)"
dst="${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/architect"
bin_dir="$HOME/.local/bin"

"$repo/scripts/sync.sh"
chmod +x "$dst/bin/architect.mjs"
mkdir -p "$bin_dir"
ln -sf "$dst/bin/architect.mjs" "$bin_dir/architect"
echo "linked $bin_dir/architect -> $dst/bin/architect.mjs"

for tool in d2 rsvg-convert; do
  command -v "$tool" >/dev/null 2>&1 || echo "note: $tool is not on PATH; architect check and render need d2, PNG output needs rsvg-convert"
done
