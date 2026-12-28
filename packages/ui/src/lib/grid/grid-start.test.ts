import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Test from './grid-start-test.svelte';

afterEach(() => {
	vi.restoreAllMocks();
	scrollTo(0, 0);
});
const FAR = 20_000;
const started = (container: Element, name: string) =>
	container.querySelector(`[aria-label="${name}"]`)!.hasAttribute('data-grid');
/** No free moment comes, as on a page that works all the time. */
const busy = () => vi.spyOn(window, 'requestIdleCallback').mockReturnValue(0);

describe('the start of a grid', () => {
	it('starts the grids near the view with the page', () => {
		const { container } = render(Test);
		expect(started(container, 'Near')).toBe(true);
		expect(started(container, 'Far')).toBe(true);
	});

	it('shows the rows of a grid far from the view, and starts it in a free moment', async () => {
		const { container } = render(Test, { gap: FAR });
		expect(started(container, 'Near')).toBe(true);
		expect(started(container, 'Far')).toBe(false);
		expect(container.querySelector('[aria-label="Far"]')!.textContent).toContain('Fig');
		await expect.poll(() => started(container, 'Far')).toBe(true);
	});

	it('starts it when the view comes near', async () => {
		busy();
		const { container } = render(Test, { gap: FAR });
		await new Promise((done) => setTimeout(done, 200));
		expect(started(container, 'Far')).toBe(false);
		container.querySelector('[aria-label="Far"]')!.scrollIntoView();
		await expect.poll(() => started(container, 'Far')).toBe(true);
	});

	it('keeps its rows in place after the start of a different grid', async () => {
		busy();
		const { container } = render(Test, { gap: FAR });
		expect(started(container, 'Near')).toBe(true);
		const far = container.querySelector('[aria-label="Far"]')!;
		const tops = [...far.querySelectorAll('[role="row"]')].map(
			(row) => row.getBoundingClientRect().top - far.getBoundingClientRect().top
		);
		expect(far.getBoundingClientRect().height).toBe(96);
		expect(tops).toEqual([0, 32, 64]);
	});

	it('starts it when the application calls a method of its handle', async () => {
		busy();
		const { container } = render(Test, { gap: FAR });
		container.querySelector('button')!.click();
		expect(started(container, 'Far')).toBe(true);
		await expect.poll(() => container.querySelector('output')!.textContent).toBe('Fig');
	});

	it('forgets a grid that goes away before it starts', async () => {
		busy();
		const { container, unmount } = render(Test, { gap: FAR });
		expect(started(container, 'Far')).toBe(false);
		await unmount();
		await new Promise((done) => setTimeout(done, 100));
		expect(document.querySelector('[data-grid]')).toBe(null);
	});
});
