import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import ClickOutsideShadowTest from './click-outside-shadow-test.svelte';

const panel = () => document.querySelector('[aria-label="Panel"]');

describe('A press outside in a page with shadow roots', () => {
	let cleanup = () => {};
	afterEach(() => cleanup());

	function setup() {
		if (!customElements.get('x-pressed')) {
			customElements.define(
				'x-pressed',
				class extends HTMLElement {
					connectedCallback() {
						if (this.shadowRoot) return;
						this.attachShadow({ mode: 'open' }).innerHTML = '<button>In the component</button>';
					}
				}
			);
		}
		const host = document.createElement('div');
		document.body.append(host);
		const onOpenChange = vi.fn();
		const app = mount(ClickOutsideShadowTest, {
			target: host.attachShadow({ mode: 'open' }),
			props: { onOpenChange }
		});
		flushSync();
		cleanup = () => {
			void unmount(app);
			host.remove();
		};
		return onOpenChange;
	}

	it('closes a panel from its trigger in a shadow root, and does not open it again', async () => {
		const onOpenChange = setup();
		const trigger = page.getByRole('button', { name: 'Trigger' });
		await userEvent.click(trigger);
		await expect.poll(panel).not.toBeNull();
		await userEvent.click(trigger);
		await expect.poll(panel).toBeNull();
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(panel()).toBeNull();
		expect(onOpenChange.mock.calls.map(([open]) => open)).toEqual([true, false]);
	});

	it('leaves the panel open for a press on a web component in it', async () => {
		setup();
		await userEvent.click(page.getByRole('button', { name: 'Trigger' }));
		await userEvent.click(page.getByRole('button', { name: 'In the component' }));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(panel()).not.toBeNull();
	});
});
