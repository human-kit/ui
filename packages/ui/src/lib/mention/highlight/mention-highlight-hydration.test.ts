import { hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import ServerTest from './mention-highlight-server-test.svelte';

const FIXTURE = 'src/lib/mention/highlight/mention-highlight-server-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) void unmount(app);
	target?.remove();
	app = target = null;
});

const layer = () => target!.querySelector<HTMLElement>('[data-mention-highlight]')!;
const field = () => target!.querySelector<HTMLElement>('[data-mention-field]')!;

/** The box of each token, from the top left corner of the field. */
function tokens() {
	const origin = field().getBoundingClientRect();
	return Array.from(layer().querySelectorAll('[data-mention-token]'), (token) => {
		const box = token.getBoundingClientRect();
		return [box.left - origin.left, box.top - origin.top, box.width, box.height];
	});
}

async function served(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
}

/** Hydrates, and reads the tokens in the first frame after it. */
async function hydratedTokens(props: Record<string, unknown>) {
	const warn = vi.spyOn(console, 'warn');
	const error = vi.spyOn(console, 'error');
	try {
		const frame = new Promise<number[][]>((resolve) =>
			requestAnimationFrame(() => resolve(tokens()))
		);
		app = hydrate(ServerTest, { target: target!, props });
		const first = await frame;
		// The copy of the styles has run, and a frame after it.
		await expect.poll(() => layer().style.width).not.toBe('');
		await new Promise((resolve) => requestAnimationFrame(resolve));
		expect(tokens()).toEqual(first);
		expect(warn).not.toHaveBeenCalled();
		expect(error).not.toHaveBeenCalled();
		return first;
	} finally {
		warn.mockRestore();
		error.mockRestore();
	}
}

describe('Mention.Highlight, hydrated', () => {
	describe.each(['input', 'textarea'])('over a %s', (kind) => {
		it.each(['before', 'after'])(
			'shows the tokens in their place from the server HTML, %s the field',
			async (order) => {
				const props = { field: kind, order, matchesField: true };
				await served(props);
				expect(getComputedStyle(layer()).visibility).toBe('visible');
				const before = tokens();
				expect(before).toHaveLength(3);

				const after = await hydratedTokens(props);
				expect(after).toHaveLength(3);
				for (const [index, box] of after.entries()) {
					for (const [side, number] of box.entries()) {
						expect(Math.abs(number - before[index][side])).toBeLessThanOrEqual(0.5);
					}
				}
			}
		);
	});

	// The classes of the field can give it a gutter, and the layer then has it too.
	it('takes the room of a scrollbar gutter one time', async () => {
		const props = { matchesField: true, both: 'scrollbar-gutter: stable;' };
		await served(props);
		const before = tokens();
		const room = (element: HTMLElement) =>
			element.clientWidth -
			parseFloat(getComputedStyle(element).paddingLeft) -
			parseFloat(getComputedStyle(element).paddingRight);
		expect(room(layer())).toBe(room(field()));

		expect(await hydratedTokens(props)).toEqual(before);
		expect(room(layer())).toBe(room(field()));
	});
});
