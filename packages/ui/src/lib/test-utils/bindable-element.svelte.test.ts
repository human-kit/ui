import { mount, unmount, type Component } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import BindableElementTest from './bindable-element-test.svelte';

const PROPS = ['element', 'triggerRef'];

const components = import.meta.glob<{ default: Component }>(
	['../**/*.svelte', '!../**/*test*.svelte', '!../**/*bench*.svelte'],
	{ eager: true }
);

/** Mounts a component as `<Part bind:element={value} />` does. Returns what it throws. */
async function bindUnset(part: Component, name: string): Promise<string> {
	const target = document.createElement('div');
	document.body.append(target);
	const props = {
		get [name]() {
			return undefined;
		},
		set [name](_value: unknown) {}
	};
	try {
		await unmount(mount(part as Component<Record<string, unknown>>, { target, props }));
	} catch (error) {
		// Most parts need a root, and say so. Svelte reads the props before that.
		return String(error);
	} finally {
		target.remove();
	}
	return '';
}

afterEach(() => vi.restoreAllMocks());

describe('a binding to an element, in a component that forwards it', () => {
	it('can be unset, in each component of the package', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		const failed: string[] = [];
		expect(Object.keys(components).length).toBeGreaterThan(100);
		for (const [path, { default: part }] of Object.entries(components)) {
			for (const name of PROPS) {
				const error = await bindUnset(part, name);
				if (error.includes('props_invalid_value')) failed.push(`${path}: ${name}`);
			}
		}
		expect(failed).toEqual([]);
	});

	it.each([undefined, null])('gets the element when it starts as %s', async (first) => {
		const elements = $state<Record<string, HTMLElement | null | undefined>>({
			root: first,
			trigger: first,
			panel: first,
			dialog: first
		});
		const screen = await render(BindableElementTest, { elements });
		expect(elements.root?.dataset.testid).toBe('root');
		expect(elements.trigger?.dataset.testid).toBe('trigger');
		expect(elements.panel?.dataset.testid).toBe('panel');
		expect(elements.dialog?.dataset.testid).toBe('dialog');
		await screen.unmount();
		expect(Object.values(elements).slice(0, 3)).toEqual([null, null, null]);
	});
});
