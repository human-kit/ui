#!/bin/bash
# Builds the site of a scenario file in `site`: build.sh <docs|editor>
set -e
if [ "$1" = editor ]; then
	if [ -n "$NEW_REF" ]; then
		git worktree add ../new "$NEW_REF"
		(cd ../new && pnpm install --frozen-lockfile)
	fi
	bash device/scenarios/editor-page/build.sh "${NEW_REF:+../new/}packages/ui" new site
	git worktree add ../old "${OLD_REF:-origin/main}"
	(cd ../old && pnpm install --frozen-lockfile)
	bash device/scenarios/editor-page/build.sh ../old/packages/ui old site
else
	pnpm --filter docs build
	cp -r docs/.vercel/output/static site
fi
