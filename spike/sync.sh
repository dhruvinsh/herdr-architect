#!/bin/sh
set -eu
src="$(cd "$(dirname "$0")" && pwd)/mod/architect-spike"
dst="$HOME/.config/herdr-app/mods/architect-spike"
mkdir -p "$dst"
rsync -a --delete "$src/" "$dst/"
herdr-app check "$dst"
