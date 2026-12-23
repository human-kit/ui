#!/bin/bash
# Builds the site of a scenario file in `site`: build.sh <docs|editor>
set -e
new=.
if [ -n "$NEW_REF" ]; then
	git worktree add ../new "$NEW_REF"; new=../new
	(cd ../new && pnpm install --frozen-lockfile)
fi
if [ "$1" = editor ]; then
	bash device/scenarios/editor-page/build.sh "$new/packages/ui" new site
	git worktree add ../old "${OLD_REF:-origin/main}"
	(cd ../old && pnpm install --frozen-lockfile)
	bash device/scenarios/editor-page/build.sh ../old/packages/ui old site
else
	(cd "$new" && pnpm --filter docs build)
	cp -r "$new/docs/.vercel/output/static" site
fi
