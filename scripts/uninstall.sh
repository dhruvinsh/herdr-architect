#!/bin/sh
set -eu

herdr_home="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
dst="$herdr_home/mods/architect"
data="$herdr_home/data/architect"
link="$HOME/.local/bin/architect"
skill="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills/architect"

purge=no
case "${1:-}" in
  "") ;;
  --purge) purge=yes ;;
  *) echo "Usage: uninstall.sh [--purge]   --purge also deletes drafts, reviewed versions and preferences" >&2; exit 2 ;;
esac

if [ -L "$link" ] && [ "$(readlink "$link")" = "$dst/bin/architect.mjs" ]; then
  rm "$link"
  echo "removed $link"
fi

if [ -L "$skill" ]; then
  echo "note: $skill is a link, left as it is"
elif grep -qs "architect guide" "$skill/SKILL.md"; then
  rm "$skill/SKILL.md"
  rmdir "$skill" 2>/dev/null || echo "note: $skill holds other files, left as it is"
  echo "removed the /architect skill"
fi

if [ -d "$dst" ]; then
  rm -r "$dst"
  echo "removed $dst"
fi

if [ "$purge" = yes ] && [ -d "$data" ]; then
  rm -r "$data"
  echo "removed $data"
elif [ -d "$data" ]; then
  echo "kept your drafts, reviewed versions and preferences in $data (--purge deletes them)"
fi
