import { describe, expect, it } from 'vitest';

/**
 * The contract that keeps the modal matrix honest.
 *
 * Every component that opens a surface above the page (it imports the popover, the portal or the
 * floating primitive) must be listed below with what covers it. A new component of that kind
 * fails this test until someone lists it, and the listing names the case of the matrix in
 * `modal-floating-matrix.test.ts` that exercises it inside a modal. A component that opens no
 * floating surface of its own states why.
 */

const sources = import.meta.glob('/src/lib/**/*.{svelte,ts}', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

const FLOATING_IMPORT =
	/from\s+['"](?:\.\.?\/)+(?:[a-z-]+\/)*(?:popover|portal)\/[^'"]*['"]|from\s+['"](?:\.\.?\/)+(?:primitives\/)floating(?:\.js)?['"]/;

/** Component directory -> the matrix case (floating kind or container) that covers it. */
const REGISTRY: Record<string, string> = {
	combobox: 'combobox, multi-combobox',
	select: 'select',
	menu: 'menu',
	'navigation-menu': 'navigation-menu',
	popover: 'popover, bare-popover, modal-popover container',
	tooltip: 'tooltip',
	'preview-card': 'preview-card',
	datepicker: 'datepicker',
	daterangepicker: 'daterangepicker',
	timepicker: 'timepicker',
	mention: 'mention',
	dialog: 'dialog, alertdialog, nested-dialog container',
	drawer: 'drawer container',
	portal: 'bare-portal',
	// The toast viewport has its own exemption (`data-hk-hide-outside-exempt`) and a test in toast.
	toast: 'toast.test.ts: the viewport stays reachable behind a modal'
};

function componentOf(path: string): string {
	return path.replace('/src/lib/', '').split('/')[0];
}

describe('floating surface registry', () => {
	const found = new Set<string>();
	for (const [path, source] of Object.entries(sources)) {
		if (/\.test\.|-test\.svelte$|test-utils|test-mocks/.test(path)) continue;
		if (FLOATING_IMPORT.test(source)) found.add(componentOf(path));
	}
	found.delete('index.ts');
	found.delete('primitives');
	found.delete('internal');
	found.delete('utils');

	it('finds the components it is meant to guard', () => {
		// A broken glob or regex would pass the next test with an empty set.
		expect(found.size).toBeGreaterThanOrEqual(8);
	});

	it.each([...found].sort())('%s is listed with the case that covers it', (component) => {
		expect(
			REGISTRY[component],
			`"${component}" opens a floating surface. Add it to REGISTRY in floating-surface-registry.test.ts and to the matrix in modal-floating-matrix.test.ts.`
		).toBeTruthy();
	});

	it.each(Object.keys(REGISTRY).sort())('%s in the registry still exists', (component) => {
		expect(
			Object.keys(sources).some((path) => path.startsWith(`/src/lib/${component}/`)),
			`"${component}" is in the registry but has no source`
		).toBe(true);
	});
});
