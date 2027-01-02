import { mount, unmount } from 'svelte';
import { expect, it } from 'vitest';
import SwitchLabelTest from '../switch/root/switch-label-test.svelte';

it('takes the name from a <label for> in the same shadow root', async () => {
	const host = document.body.appendChild(document.createElement('div'));
	const root = host.attachShadow({ mode: 'open' });
	const app = mount(SwitchLabelTest, { target: root, props: { ariaLabel: '' } });
	const label = root.querySelector('label')!;

	await expect.poll(() => label.id).not.toBe('');
	expect(root.querySelector('[role="switch"]')!.getAttribute('aria-labelledby')).toBe(label.id);

	await unmount(app);
	host.remove();
});
