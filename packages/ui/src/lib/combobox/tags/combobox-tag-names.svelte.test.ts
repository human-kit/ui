import { flushSync, hydrate, unmount } from 'svelte';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, userEvent } from 'vitest/browser';
import ComboBoxTagNamesTest from './combobox-tag-names-test.svelte';

const FIXTURE = 'src/lib/combobox/tags/combobox-tag-names-test.svelte';

const fruits = [
	{ id: 'f1', name: 'Apple' },
	{ id: 'f2', name: 'Banana' },
	{ id: 'f3', name: 'Cherry' }
];

function tagsOf(container: Element) {
	return [...container.querySelectorAll('[data-tag-id]')].map((tag) => tag.textContent?.trim());
}

async function open(container: Element) {
	await userEvent.click(container.querySelector('input')!);
	await expect.poll(() => document.querySelectorAll('[role="option"]').length).toBeGreaterThan(0);
}

async function close() {
	await userEvent.keyboard('{Escape}');
	await expect.poll(() => document.querySelector('[role="option"]')).toBeNull();
}

describe('The name of a tag', () => {
	it('comes from `items` before the list opens', async () => {
		const screen = await render(ComboBoxTagNamesTest, { items: fruits, value: ['f1', 'f3'] });

		expect(tagsOf(screen.container)).toEqual(['Apple', 'Cherry']);
		await expect.element(screen.getByRole('button', { name: 'Remove Apple' })).toBeInTheDocument();
	});

	it('is in the server HTML, and the hydration keeps it', { timeout: 60_000 }, async () => {
		const props = { items: fruits, value: ['f1', 'f3'] };
		const target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		expect(tagsOf(target)).toEqual(['Apple', 'Cherry']);

		const tag = target.querySelector('[data-tag-id]');
		const warn = vi.spyOn(console, 'warn');
		const app = hydrate(ComboBoxTagNamesTest, { target, props });
		onTestFinished(async () => {
			warn.mockRestore();
			await unmount(app);
			target.remove();
		});
		flushSync();
		expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		expect(target.querySelector('[data-tag-id]')).toBe(tag);
		expect(tagsOf(target)).toEqual(['Apple', 'Cherry']);
	});

	it('comes when `items` comes later', async () => {
		const screen = await render(ComboBoxTagNamesTest, { items: [], value: ['f2'] });
		expect(tagsOf(screen.container)).toEqual(['f2']);

		await screen.rerender({ items: fruits });
		expect(tagsOf(screen.container)).toEqual(['Banana']);
	});

	it('follows a value that the parent changes while the list is closed', async () => {
		const screen = await render(ComboBoxTagNamesTest, {
			items: fruits,
			value: ['f1'],
			controlledValue: true
		});

		await screen.rerender({ value: ['f3', 'f2'] });
		expect(tagsOf(screen.container)).toEqual(['Cherry', 'Banana']);
	});

	it('stays when the results of a server replace `items`', async () => {
		const screen = await render(ComboBoxTagNamesTest, {
			items: fruits,
			value: ['f1'],
			filter: null,
			onInputChange: (text) => void screen.rerender({ items: text ? [fruits[1]] : fruits })
		});
		await open(screen.container);
		await userEvent.keyboard('ban');

		await expect.poll(() => document.querySelectorAll('[role="option"]').length).toBe(1);
		expect(tagsOf(screen.container)).toEqual(['Apple']);
	});

	it('changes with the name in `items`, as with a different language', async () => {
		const screen = await render(ComboBoxTagNamesTest, { items: fruits });
		await open(screen.container);
		await userEvent.keyboard('{ArrowDown}{Enter}');
		await close();
		expect(tagsOf(screen.container)).toEqual(['Apple']);

		await screen.rerender({ items: [{ id: 'f1', name: 'Manzana' }] });
		expect(tagsOf(screen.container)).toEqual(['Manzana']);
	});

	it('stays the text of the option that the user selected', async () => {
		const screen = await render(ComboBoxTagNamesTest, {
			items: fruits,
			options: [{ id: 'f1', name: 'Apple', text: 'Apple (red)' }]
		});
		await open(screen.container);
		await userEvent.keyboard('{ArrowDown}{Enter}');
		expect(tagsOf(screen.container)).toEqual(['Apple (red)']);

		for (let turn = 0; turn < 2; turn += 1) {
			await close();
			expect(tagsOf(screen.container)).toEqual(['Apple (red)']);
			await open(screen.container);
		}
	});

	describe('without `items`', () => {
		it('stays after the list closes', async () => {
			const screen = await render(ComboBoxTagNamesTest, { options: fruits, value: ['f2'] });
			await open(screen.container);
			await expect.poll(() => tagsOf(screen.container)).toEqual(['Banana']);

			await close();
			expect(tagsOf(screen.container)).toEqual(['Banana']);
			await screen.rerender({ value: ['f2', 'f3'] });
			expect(tagsOf(screen.container)).toEqual(['Banana', 'Cherry']);
		});

		it('stays while the filter hides the option', async () => {
			const screen = await render(ComboBoxTagNamesTest, { options: fruits, value: ['f2'] });
			await open(screen.container);
			await expect.poll(() => tagsOf(screen.container)).toEqual(['Banana']);

			await userEvent.keyboard('app');
			await expect.poll(() => document.querySelectorAll('[role="option"]').length).toBe(1);
			expect(tagsOf(screen.container)).toEqual(['Banana']);
		});

		it('comes from a disabled option', async () => {
			const screen = await render(ComboBoxTagNamesTest, {
				options: [{ ...fruits[0], disabled: true }, fruits[1]],
				value: ['f1']
			});
			await open(screen.container);
			await expect.poll(() => tagsOf(screen.container)).toEqual(['Apple']);
		});
	});
});
