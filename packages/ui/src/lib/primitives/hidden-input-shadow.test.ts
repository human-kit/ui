import { mount, unmount } from 'svelte';
import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import Fixture from './hidden-input-shadow-test.svelte';

it('takes the name of a control from a label in the same shadow root', async () => {
	const host = document.createElement('div');
	document.body.append(host);
	const app = mount(Fixture, { target: host.attachShadow({ mode: 'open' }) });
	try {
		for (const [role, name] of [
			['checkbox', 'I accept the terms'],
			['radio', 'Small']
		]) {
			await expect.poll(() => page.getByRole(role, { name }).elements()).toHaveLength(1);
		}
	} finally {
		await unmount(app);
		host.remove();
	}
});
