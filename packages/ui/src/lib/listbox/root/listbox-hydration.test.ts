import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';
import ListBoxVirtualRangeTest from './listbox-virtual-range-test.svelte';

const FIXTURE = 'src/lib/listbox/root/listbox-virtual-range-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = target = null;
});

describe('ListBox.Root, virtualized, hydrated', () => {
	it('has the full height, and the rows in place, before the first measurement', async () => {
		target = document.createElement('div');
		target.innerHTML = '<style>[role="option"] { height: 24px }</style><div></div>';
		const root = target.lastElementChild as HTMLElement;
		root.innerHTML = await commands.renderOnServer(FIXTURE, {});
		document.body.append(target);
		const list = root.querySelector('[role="listbox"]') as HTMLElement;
		const measure = () => ({
			height: list.scrollHeight,
			first: list.querySelector('[role="option"]')?.getBoundingClientRect().toJSON()
		});
		const before = measure();

		app = hydrate(ListBoxVirtualRangeTest, { target: root });
		flushSync();
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

		expect(before.height).toBeGreaterThan(list.clientHeight);
		expect(measure()).toEqual(before);
	});
});
