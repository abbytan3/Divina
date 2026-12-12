#!/bin/sh
# Writes every app icon from the ONE square source image, public/logo-source.png.
# Uses macOS `sips`, so no dependency is added. Run: sh scripts/make-icons.sh
# Source: a square PNG, 1024x1024 or at least 512x512, with its own background.
set -eu
cd "$(dirname "$0")/.."

SRC=public/logo-source.png
OUT=public/icons
# Colour around the maskable icon's safe zone: the source's background (hex, no #).
PAD_COLOR=F5F1E8

[ -f "$SRC" ] || { echo "Missing $SRC" >&2; exit 1; }
command -v sips >/dev/null || { echo "This script needs macOS sips" >&2; exit 1; }
mkdir -p "$OUT"

sips -s format png -z 192 192 "$SRC" --out "$OUT/icon-192.png" >/dev/null
sips -s format png -z 512 512 "$SRC" --out "$OUT/icon-512.png" >/dev/null
sips -s format png -z 180 180 "$SRC" --out "$OUT/apple-touch-icon.png" >/dev/null

# Maskable: the logo at 80% inside a padded square, so Android's crop never cuts it.
sips -s format png -z 410 410 "$SRC" --out "$OUT/icon-maskable-512.png" >/dev/null
sips --padToHeightWidth 512 512 --padColor "$PAD_COLOR" "$OUT/icon-maskable-512.png" >/dev/null

echo "Icons written to $OUT from $SRC"
