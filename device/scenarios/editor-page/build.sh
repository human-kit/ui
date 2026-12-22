#!/bin/bash
# usage: build.sh <packages/ui of the tree to build> <old|new> <out>
set -e
here="$(cd "$(dirname "$0")" && pwd)"; out="$(mkdir -p "$3" && cd "$3" && pwd)"
cd "$1"; rm -rf device-page; mkdir device-page
cp "$here"/index.html "$here"/main.ts "$here"/App.svelte device-page/
cat > device-page/vite.config.mjs <<'E'
import { svelte } from '@sveltejs/vite-plugin-svelte';
export default { root: import.meta.dirname, base: './', plugins: [svelte({ configFile: '../svelte.config.js' })], build: { outDir: process.env.OUT, emptyOutDir: true, target: 'es2022', minify: false } };
E
OUT="$out/$2" pnpm exec vite build --config device-page/vite.config.mjs
rm -rf device-page
