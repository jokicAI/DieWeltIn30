#!/bin/bash
# bash setup.sh <project dir>   — copies the kit, installs three.js r160 + playwright (npm registry only).
set -e; SK="$(cd "$(dirname "$0")/.." && pwd)"; P="$1"; mkdir -p "$P/work" "$P/out" "$P/photos"
cp -r "$SK" "$P/kit"; cp "$SK"/tools/*.py "$SK"/tools/*.sh "$SK"/tools/*.mjs "$P/"
cd "$P"; [ -f package.json ] || npm init -y >/dev/null
npm i --silent three@0.160.0 playwright >/dev/null 2>&1 || npm i three@0.160.0 playwright
python3 -c "import numpy, PIL" 2>/dev/null || pip install --break-system-packages -q numpy pillow
fc-list | grep -qi "archivo black" || echo "WARN: font 'Archivo Black' missing (captions/text fall back)"
echo "ready: $P"
