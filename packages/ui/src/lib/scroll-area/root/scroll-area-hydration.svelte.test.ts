import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { byTestId, frames, measured } from '../../test-utils/scroll-area.js';
import ScrollAreaTest from './scroll-area-test.svelte';

const FIXTURE = 'src/lib/scroll-area/root/scroll-area-test.svelte';

let target: HTMLElement | null = null;
let styles: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

/** The page as the server sends it: also with the rules that the area writes in the head. */
async function serverPage(props: Record<string, unknown>) {
	const { head, body } = await commands.renderPageOnServer(FIXTURE, props);
	// The `<noscript>` of a parsed page does nothing while scripting is on.
	styles = document.createElement('div');
	styles.innerHTML = head.replace(/<noscript>.*<\/noscript>/, '');
	target = document.createElement('div');
	target.innerHTML = body;
	document.body.append(styles, target);
	await frames();
	return target;
}

const EDGES = ['x-start', 'x-end', 'y-start', 'y-end'];
const edges = () => {
	const style = getComputedStyle(byTestId('viewport'));
	return EDGES.map((edge) => {
		// The timeline of WebKit rounds to a fraction of a pixel.
		const value = parseFloat(style.getPropertyValue(`--scroll-area-overflow-${edge}`));
		return `${Math.round(value)}px`;
	});
};

const hasScrollTimeline = CSS.supports('animation-timeline: scroll()');

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	styles?.remove();
	styles = null;
	app = null;
	target = null;
});

describe('ScrollArea, hydrated', () => {
	it('keeps the server elements, moves nothing, and keeps the scroll position', async () => {
		const props = { orientation: 'both' as const, width: 500 };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const parts = ['root', 'viewport', 'content', 'bar-y', 'thumb-y', 'bar-x', 'corner'];
		const before = parts.map((id) => byTestId(id));
		// The user can scroll before the page hydrates.
		byTestId('viewport').scrollTop = 60;
		await frames();
		// A browser can round the position to a pixel of the screen.
		const top = byTestId('viewport').scrollTop;
		const rect = JSON.stringify(byTestId('content').getBoundingClientRect());

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(ScrollAreaTest, { target, props });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}
		await measured();
		expect(parts.map((id) => byTestId(id))).toEqual(before);
		expect(JSON.stringify(byTestId('content').getBoundingClientRect())).toBe(rect);
		expect(byTestId('viewport').scrollTop).toBe(top);
		expect(byTestId('root').getAttribute('data-overflow-y-start')).toBe('true');
		expect(byTestId('root').style.getPropertyValue('--scroll-area-overflow-y-start')).toBe('60px');
	});

	it.runIf(hasScrollTimeline).each([
		[
			'a long content',
			{ orientation: 'both' as const, width: 500 },
			0,
			['0px', '100px', '0px', '100px']
		],
		['a content a little longer', { height: 140 }, 0, ['0px', '0px', '0px', '40px']],
		['a content that fits', { height: 50 }, 0, ['0px', '0px', '0px', '0px']],
		['a scroll before the hydration', {}, 60, ['0px', '0px', '60px', '100px']]
	])('knows the edges at the first paint: %s', async (_, props, top, expected) => {
		const page = await serverPage(props);
		byTestId('viewport').scrollTop = top;
		await frames();
		expect(edges()).toEqual(expected);

		// The same values from the script: no frame between them shows another one.
		const seen = new Set<string>();
		let watch = true;
		const read = () => {
			if (!watch) return;
			seen.add(edges().join(' '));
			requestAnimationFrame(read);
		};
		requestAnimationFrame(read);
		app = hydrate(ScrollAreaTest, { target: page, props });
		await frames(6);
		watch = false;
		expect([...seen]).toEqual([expected.join(' ')]);
		expect(byTestId('root').getAttribute('style')).not.toContain('unmeasured');
		expect(byTestId('root').getAnimations()).toEqual([]);
	});

	it.runIf(hasScrollTimeline)(
		'shows the scrollbar of the auto mode at the first paint',
		async () => {
			const props = { visibility: 'auto' as const, barStyle: 'transition: opacity 1s' };
			const page = await serverPage(props);
			const bar = getComputedStyle(byTestId('bar-y'));
			expect([bar.opacity, bar.visibility]).toEqual(['1', 'visible']);

			app = hydrate(ScrollAreaTest, { target: page, props });
			await measured();
			// The transition of the consumer does not start again from 0.
			expect([bar.opacity, bar.visibility]).toEqual(['1', 'visible']);
		}
	);

	it('hides the scrollbar of the auto mode while the content fits', async () => {
		await serverPage({ visibility: 'auto', height: 50 });
		const bar = getComputedStyle(byTestId('bar-y'));
		expect([bar.opacity, bar.visibility]).toEqual(['0', 'hidden']);
	});
});
