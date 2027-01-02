// Stored values of two toolchains are not comparable: a new bundler or compiler changes every
// weight with no change in the subject. The gate builds both sides in one run, so this matters
// only for what reads stored values: the history, the report and the budgets.

// The tools whose new major version starts a new line. A minor or a patch moves a few bytes,
// which the thresholds of the gate take.
export const BREAKING = ['vite', 'svelte'];

/** `"vite 7, svelte 5"`, or null when nothing is known. */
export function toolchainLine(toolchain, breaking = BREAKING) {
	const parts = breaking
		.filter((tool) => toolchain?.[tool] != null)
		.map((tool) => `${tool} ${String(toolchain[tool]).split('.')[0]}`);
	return parts.join(', ') || null;
}

/** False only when both lines are known and differ. */
export const sameLine = (a, b) => !a || !b || a === b;
