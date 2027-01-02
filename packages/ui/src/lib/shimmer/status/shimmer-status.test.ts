import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ShimmerTest from '../root/shimmer-test.svelte';
import StatusChildrenTest from './shimmer-status-children-test.svelte';

const LABELS = ['Searching', 'Reading', 'Writing'];

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

async function advance(ms: number) {
	await vi.advanceTimersByTimeAsync(ms);
	await tick();
}

/** The changes of text in the live region that a screen reader can read. */
function watchAnnouncements(root: HTMLElement) {
	const texts: string[] = [];
	const observer = new MutationObserver((records) => {
		for (const record of records) {
			if (record.type === 'attributes') continue;
			const node = record.target as Element;
			const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
			if (element?.closest('[aria-hidden="true"]')) continue;
			texts.push(element?.textContent ?? '');
		}
	});
	observer.observe(root, { characterData: true, childList: true, subtree: true });
	return { texts, stop: () => observer.disconnect() };
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('Shimmer.Status', () => {
	it('shows the first label, with its text and position in data attributes', async () => {
		await render(ShimmerTest, { text: null, labels: LABELS });
		const status = byTestId('status');
		expect(status?.tagName).toBe('SPAN');
		expect(status?.textContent).toBe('Searching');
		expect(status?.getAttribute('data-shimmer-status')).toBe('true');
		expect(status?.getAttribute('data-text')).toBe('Searching');
		expect(status?.getAttribute('data-index')).toBe('0');
	});

	it('shows each label for one interval, and goes back to the first after the last', async () => {
		await render(ShimmerTest, { text: null, labels: LABELS, interval: 1000 });
		const status = byTestId('status');

		await advance(999);
		expect(status?.textContent).toBe('Searching');
		await advance(1);
		expect(status?.textContent).toBe('Reading');
		expect(status?.getAttribute('data-text')).toBe('Reading');
		expect(status?.getAttribute('data-index')).toBe('1');
		await advance(1000);
		expect(status?.textContent).toBe('Writing');
		await advance(1000);
		expect(status?.textContent).toBe('Searching');
	});

	it('goes on when the parent gives the same labels in a new array', async () => {
		const props = () => ({ text: null, labels: [...LABELS], interval: 1000 });
		const { rerender } = await render(ShimmerTest, props());
		const seen: (string | null | undefined)[] = [];
		for (let i = 0; i < 4; i++) {
			await advance(500);
			seen.push(byTestId('status')?.textContent);
			await rerender(props());
		}
		expect(seen).toEqual(['Searching', 'Reading', 'Reading', 'Writing']);
		// A new label in its place stays for its own interval.
		await advance(500);
		await rerender({ labels: ['Searching', 'Reading', 'Drawing'] });
		await advance(999);
		expect(byTestId('status')?.textContent).toBe('Drawing');
		await advance(1);
		expect(byTestId('status')?.textContent).toBe('Searching');
	});

	it('uses an interval of 3000 milliseconds by default', async () => {
		await render(ShimmerTest, { text: null, labels: LABELS });
		await advance(2999);
		expect(byTestId('status')?.textContent).toBe('Searching');
		await advance(1);
		expect(byTestId('status')?.textContent).toBe('Reading');
	});

	it('changes the live region once per label', async () => {
		await render(ShimmerTest, { text: null, labels: LABELS, interval: 1000, elapsed: true });
		const live = watchAnnouncements(byTestId('root') as HTMLElement);

		await advance(3000);
		live.stop();
		// The elapsed time counted three seconds too, out of the reach of the screen reader.
		expect(byTestId('elapsed')?.textContent).toBe('3s');
		expect(live.texts).toEqual(['Reading', 'Writing', 'Searching']);
	});

	it('keeps the last label without loop', async () => {
		await render(ShimmerTest, { text: null, labels: LABELS, interval: 1000, loop: false });
		await advance(5000);
		expect(byTestId('status')?.textContent).toBe('Writing');
		expect(vi.getTimerCount()).toBe(0);
	});

	it('stops while the work does not run, and starts again from the first label', async () => {
		const screen = await render(ShimmerTest, { text: null, labels: LABELS, interval: 1000 });
		await advance(1000);
		expect(byTestId('status')?.textContent).toBe('Reading');

		await screen.rerender({ active: false });
		await advance(5000);
		expect(byTestId('status')?.textContent).toBe('Reading');

		await screen.rerender({ active: true });
		expect(byTestId('status')?.textContent).toBe('Searching');
		await advance(1000);
		expect(byTestId('status')?.textContent).toBe('Reading');
	});

	it('holds the label when the user asks for less motion', async () => {
		vi.spyOn(window, 'matchMedia').mockImplementation(
			() =>
				({
					matches: true,
					addEventListener: () => {},
					removeEventListener: () => {}
				}) as unknown as MediaQueryList
		);
		await render(ShimmerTest, { text: null, labels: LABELS, interval: 1000 });
		await advance(5000);
		expect(byTestId('status')?.textContent).toBe('Searching');
	});

	it('holds a shorter list at its last label', async () => {
		const screen = await render(ShimmerTest, { text: null, labels: LABELS, interval: 1000 });
		await advance(2000);
		expect(byTestId('status')?.textContent).toBe('Writing');

		await screen.rerender({ labels: ['Done'] });
		expect(byTestId('status')?.textContent).toBe('Done');
		expect(byTestId('status')?.getAttribute('data-index')).toBe('0');
		expect(vi.getTimerCount()).toBe(0);
	});

	it('gives the label and its position to its children', async () => {
		await render(StatusChildrenTest, { labels: LABELS, interval: 1000 });
		const status = byTestId('status');
		expect(status?.textContent).toBe('1/3 Searching');
		await advance(1000);
		expect(status?.textContent).toBe('2/3 Reading');
	});

	it('clears its timer when it goes', async () => {
		const screen = await render(ShimmerTest, { text: null, labels: LABELS, interval: 1000 });
		expect(vi.getTimerCount()).toBe(1);
		await screen.rerender({ mounted: false });
		expect(vi.getTimerCount()).toBe(0);
	});
});
