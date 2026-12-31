import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands, page } from 'vitest/browser';
import { panelOf, statesOf } from '../../test-utils/stepper.js';
import Fixture from './stepper-test.svelte';

let cleanup: (() => void) | undefined;
afterEach(() => cleanup?.());

describe('Stepper hydration', () => {
	it('keeps the elements of the server and works', async () => {
		const warn = vi.spyOn(console, 'warn');
		const props = { root: { defaultValue: 'plan' } };
		const host = document.createElement('div');
		host.innerHTML = await commands.renderOnServer(
			'src/lib/stepper/root/stepper-test.svelte',
			props
		);
		document.body.append(host);
		const panel = host.querySelector('[data-stepper-content]');
		const app = hydrate(Fixture, { target: host, props });
		flushSync();
		cleanup = () => {
			unmount(app);
			host.remove();
		};
		expect(warn).not.toHaveBeenCalled();
		expect(host.querySelector('[data-stepper-content]')).toBe(panel);
		expect(statesOf(host)).toEqual(['completed', 'current', 'upcoming']);
		await page.getByRole('button', { name: 'Next' }).click();
		expect(panelOf(host)).toBe('Review');
	});
});
