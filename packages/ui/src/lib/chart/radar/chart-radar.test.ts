import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MarkTest from '../composition/mark-test.svelte';

/** The names around the circle that a reader sees, with their places. */
const shown = () =>
	[...document.querySelectorAll('[data-radar-labels] text')]
		.filter((text) => getComputedStyle(text).visibility !== 'hidden')
		.map((text) => ({ name: text.textContent, box: text.getBoundingClientRect() }));

function radar(names: string[], size: number) {
	render(MarkTest, {
		mark: 'Radar',
		scales: { x: 'band' },
		root: { data: names.map((k, i) => ({ k, v: i + 1 })), x: 'k', y: 'v' },
		width: size,
		height: size,
		legend: false
	});
}

/** The distance from the center to the first name, which is above the circle. */
const reach = () => -Number(document.querySelector('[data-radar-labels] text')!.getAttribute('y'));

const settle = async () => {
	for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

function expectInside() {
	const svg = document.querySelector('svg')!.getBoundingClientRect();
	for (const { name, box } of shown()) {
		expect(box.left, name!).toBeGreaterThanOrEqual(svg.left - 0.5);
		expect(box.right, name!).toBeLessThanOrEqual(svg.right + 0.5);
	}
}

describe('Chart.Radar names', () => {
	it('keeps the radius while the names have room', async () => {
		radar(['A', 'B', 'C', 'D'], 300);
		await settle();
		// Half of 300, less the space for the names, and the gap to them.
		expect(reach()).toBe(150 - 28 + 10);
		expectInside();
		expect(shown()).toHaveLength(4);
	});

	it('makes the circle smaller for a long name at a side', async () => {
		const names = ['Speed', 'Long trips', 'Price', 'Safety'];
		radar(names, 300);
		await settle();
		expect(reach()).toBeLessThan(150 - 28 + 10);
		expect(shown().map(({ name }) => name)).toEqual(names);
		expectInside();
	});

	it('keeps half of the circle, and hides a name that still has no room', async () => {
		radar(['Speed', 'A name that is much too long for a small chart', 'Price', 'Safety'], 240);
		await settle();
		expect(reach()).toBe((120 - 28) / 2 + 10);
		expect(shown().map(({ name }) => name)).toEqual(['Speed', 'Price', 'Safety']);
		expectInside();
	});
});
