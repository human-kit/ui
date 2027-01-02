import { mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import ShadowRootTest from './shadow-root-test.svelte';

type Props = { mark?: 'bar' | 'sankey' | 'chord' | 'treemap' };

let stop: (() => void) | undefined;
afterEach(() => stop?.());

/** Starts a chart in a shadow root, or in the document of a frame. */
async function start(place: 'shadow root' | 'frame', props: Props = {}) {
	const host = document.createElement(place === 'frame' ? 'iframe' : 'div');
	document.body.append(host);
	const tree =
		place === 'frame'
			? (host as HTMLIFrameElement).contentDocument!
			: host.attachShadow({ mode: 'open' });
	const app = mount(ShadowRootTest, {
		target: (tree as Document).body ?? (tree as ShadowRoot),
		props
	});
	stop = () => {
		void unmount(app);
		host.remove();
	};
	await tick();
	const active = () => tree.activeElement?.getAttribute('aria-label');
	const tooltip = () =>
		tree
			.querySelector('[data-tooltip]:not([data-exiting])')
			?.textContent?.trim()
			.replace(/\s+/g, ' ');
	const points = () => [...tree.querySelectorAll<SVGElement>('[data-point]')];
	return { tree, points, active, tooltip };
}

describe('Chart: in a shadow root', () => {
	it('moves the focus with the keyboard, with its ring and its tooltip', async () => {
		const { tree, points, active, tooltip } = await start('shadow root');
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(active()).toBe('b, 5');
		await expect.poll(tooltip).toBe('b 5');
		await userEvent.keyboard('{End}');
		expect(active()).toBe('c, 2');
		await expect.poll(() => tree.querySelectorAll('[data-focus-visible="true"]').length).toBe(2);
	});

	it.each([
		['sankey', '{ArrowDown}'],
		['chord', '{ArrowRight}'],
		['treemap', '{ArrowDown}']
	] as const)('moves the focus in a %s', async (mark, key) => {
		const { points, active } = await start('shadow root', { mark });
		const first = points().find((point) => point.getAttribute('tabindex') === '0')!;
		first.focus();
		// The first key of a sankey goes from the first column to the next one.
		if (mark === 'sankey') await userEvent.keyboard('{ArrowRight}');
		const before = active();
		await userEvent.keyboard(key);
		expect(active()).not.toBe(before);
	});
});

describe.each(['shadow root', 'frame'] as const)('Chart: a finger in a %s', (place) => {
	it('opens the tooltip with a tap, and closes it with a tap outside', async () => {
		const { tree, points, tooltip } = await start(place);
		const tap = (target: Element) => {
			const { left, top, width, height } = target.getBoundingClientRect();
			const init = {
				bubbles: true,
				composed: true,
				pointerType: 'touch',
				clientX: left + width / 2,
				clientY: top + height / 2
			};
			for (const type of ['pointerdown', 'pointerup', 'pointerleave']) {
				target.dispatchEvent(new PointerEvent(type, init));
			}
		};
		tap(points()[1]);
		await expect.poll(tooltip).toBe('b 5');
		tap(points()[2]);
		await expect.poll(tooltip).toBe('c 2');
		tap(tree.querySelector('button')!);
		await expect.poll(tooltip).toBeUndefined();
	});
});
