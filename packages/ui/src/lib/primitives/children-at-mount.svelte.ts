import { untrack } from 'svelte';
import { dev } from '../internal/environment.js';

/**
 * The `children` snippet of a part that a page mounts by the hundred (a button, a toggle, a tab),
 * read once at mount. A snippet prop rendered from a constant is a plain call; rendered from the
 * prop it is a block with its own effects and maps on every instance, about a sixth of the mount
 * time and of the memory of a button. The content of the snippet stays reactive; a different
 * snippet passed later is not rendered.
 *
 * In development, a different snippet passed later logs a warning, so the change is not lost
 * silently. A production build does not make that effect.
 */
export function childrenAtMount<T>(part: string, children: () => T): T {
	const initial = untrack(children);
	if (dev) {
		$effect.pre(() => {
			if (children() !== initial) {
				console.warn(
					`[human-kit] ${part} renders the \`children\` snippet that it got at mount. ` +
						'To render a different snippet, mount it again, for example inside `{#key}`.'
				);
			}
		});
	}
	return initial;
}
