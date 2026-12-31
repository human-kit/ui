import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { tagsOf } from '../../test-utils/tags-input.js';
import Fixture from './tags-input-test.svelte';

const FIXTURE = 'src/lib/tags-input/root/tags-input-test.svelte';

let cleanup: (() => void) | undefined;
afterEach(() => cleanup?.());

async function setup(props: Record<string, unknown>, beforeHydration?: (host: Element) => void) {
	const body = await commands.renderOnServer(FIXTURE, props);
	const host = document.createElement('div');
	host.innerHTML = body;
	document.body.append(host);
	const listitem = host.querySelector('[role=listitem]');
	beforeHydration?.(host);
	const app = hydrate(Fixture, { target: host, props });
	flushSync();
	cleanup = () => {
		unmount(app);
		host.remove();
	};
	return { host, listitem };
}

describe('TagsInput hydration', () => {
	it('keeps the elements of the server and works', async () => {
		const { host, listitem } = await setup({ root: { defaultValue: ['a'] } });
		expect(host.querySelector('[role=listitem]')).toBe(listitem);
		await userEvent.click(host.querySelector('[data-tags-input-input]')!);
		await userEvent.keyboard('b{Enter}');
		expect(tagsOf(host)).toEqual(['a', 'b']);
	});

	it('keeps the text that the user typed before the hydration', async () => {
		const { host } = await setup({ root: { defaultValue: ['a'] } }, (server) => {
			server.querySelector<HTMLInputElement>('[data-tags-input-input]')!.value = 'one,tw';
		});
		const field = host.querySelector<HTMLInputElement>('[data-tags-input-input]')!;
		await expect.poll(() => tagsOf(host)).toEqual(['a', 'one']);
		expect(field.value).toBe('tw');
	});
});
