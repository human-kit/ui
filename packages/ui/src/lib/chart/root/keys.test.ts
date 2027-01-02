import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { Component } from 'svelte';
import { focusedName, points } from '../../test-utils/chart.js';
import ChordTest from '../chord/chord-test.svelte';
import SankeyTest from '../sankey/sankey-test.svelte';
import TreeTest from '../treemap/tree-test.svelte';
import MarkTest from '../composition/mark-test.svelte';

const data = [
	{ k: 'a', v: 1 },
	{ k: 'b', v: 2 }
];
const base = {
	mark: 'Bar' as const,
	scales: { x: 'band' as const },
	root: { data, x: 'k', y: 'v' }
};

/** Presses a key on the focused point, and says whether the page does not get it. */
function takes(key: string, modifiers: KeyboardEventInit = {}) {
	const event = new KeyboardEvent('keydown', {
		key,
		bubbles: true,
		cancelable: true,
		...modifiers
	});
	document.activeElement!.dispatchEvent(event);
	return event.defaultPrevented;
}

describe('the keys of a chart', () => {
	it.each([
		[0, ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'PageUp']],
		[1, ['ArrowRight', 'ArrowUp', 'ArrowDown', 'End', 'PageDown']]
	])('do not scroll the page when point %d cannot move further', async (index, keys) => {
		await render(MarkTest, base);
		points()[index].focus();
		const name = focusedName();
		expect(keys.filter((key) => !takes(key))).toEqual([]);
		expect(focusedName()).toBe(name);
	});

	it('leave the other keys to the page', async () => {
		await render(MarkTest, base);
		points()[0].focus();
		expect(['a', 'Tab', 'F5'].filter((key) => takes(key))).toEqual([]);
	});

	// For example Alt and ArrowLeft goes to the page before this one.
	it.each(['altKey', 'ctrlKey', 'metaKey'])(
		'leave a key with %s to the browser',
		async (modifier) => {
			await render(MarkTest, base);
			points()[0].focus();
			const name = focusedName();
			const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
			expect(keys.filter((key) => takes(key, { [modifier]: true }))).toEqual([]);
			expect(focusedName()).toBe(name);
		}
	);

	it('keep the page at rest under a real key at the end of the data', async () => {
		await render(MarkTest, base);
		// After the chart: the point is in view, and the page can scroll.
		const spacer = document.body.appendChild(document.createElement('div'));
		spacer.style.height = '300vh';
		try {
			points()[1].focus();
			scrollTo(0, 0);
			await userEvent.keyboard('{ArrowDown}{End}{PageDown}{ArrowRight}');
			await new Promise((resolve) => setTimeout(resolve, 300));
			expect(scrollY).toBe(0);
		} finally {
			spacer.remove();
			scrollTo(0, 0);
		}
	});

	// These marks have keys of their own.
	it.each([
		['a chord', ChordTest],
		['a sankey', SankeyTest],
		['a hierarchy', TreeTest]
	] as unknown as [string, Component][])(
		'leave a modified arrow to the browser on %s',
		async (_name, Fixture) => {
			await render(Fixture);
			points()[0].focus();
			const name = focusedName();
			const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
			expect(keys.filter((key) => takes(key, { altKey: true }))).toEqual([]);
			expect(focusedName()).toBe(name);
		}
	);
});
