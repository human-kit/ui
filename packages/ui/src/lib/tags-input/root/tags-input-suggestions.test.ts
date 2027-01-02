import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { ComponentProps } from 'svelte';
import { axeViolations } from '../../test-utils/axe.js';
import { activeTag, tagsOf } from '../../test-utils/tags-input.js';
import Fixture from './tags-input-suggestions-test.svelte';

async function setup(props: ComponentProps<typeof Fixture> = {}) {
	const screen = await render(Fixture, { props });
	const field = screen.container.querySelector<HTMLInputElement>('[data-tags-input-input]')!;
	return { ...screen, field };
}

const option = (name: string) =>
	[...document.querySelectorAll<HTMLElement>('[role=option]')].find(
		(node) => node.textContent?.trim() === name
	);

describe('TagsInput with a ComboBox', () => {
	it('keeps the role and the name of both components', async () => {
		const { container, getByRole } = await setup();
		await expect.element(getByRole('combobox', { name: 'Fruits' })).toBeInTheDocument();
		expect(await axeViolations(container)).toBe('');
	});

	it('adds a text that is not in the list with Enter', async () => {
		const { container, field } = await setup();
		await userEvent.click(field);
		await userEvent.keyboard('papaya{Enter}');
		expect(tagsOf(container)).toEqual(['kiwi', 'papaya']);
		await expect.poll(() => field.value).toBe('');
		await userEvent.keyboard('fig,li');
		expect(tagsOf(container)).toEqual(['kiwi', 'papaya', 'fig']);
		await expect.poll(() => field.value).toBe('li');
	});

	it('adds the option under the arrow keys with Enter', async () => {
		const { container, field } = await setup();
		await userEvent.click(field);
		await userEvent.keyboard('an');
		await expect.poll(() => option('banana')).toBeTruthy();
		await userEvent.keyboard('{ArrowDown}{Enter}');
		expect(tagsOf(container)).toEqual(['kiwi', 'banana']);
		await expect.poll(() => field.value).toBe('');
		expect(document.activeElement).toBe(field);
		// The next option, in the same way: the combobox has no selection of its own.
		await userEvent.keyboard('ch');
		await expect.poll(() => option('cherry')).toBeTruthy();
		await userEvent.keyboard('{ArrowDown}{Enter}');
		expect(tagsOf(container)).toEqual(['kiwi', 'banana', 'cherry']);
		await expect.poll(() => field.value).toBe('');
	});

	it.each([false, true])('adds the option that the user presses (addOnBlur: %s)', async (on) => {
		const { container, field } = await setup({ addOnBlur: on });
		await userEvent.click(field);
		await userEvent.keyboard('man');
		await expect.poll(() => option('mango')).toBeTruthy();
		await userEvent.click(option('mango')!);
		expect(tagsOf(container)).toEqual(['kiwi', 'mango']);
		await expect.poll(() => field.value).toBe('');
	});

	it('adds the text on blur before the combobox empties the field', async () => {
		const { container, field } = await setup({ addOnBlur: true });
		await userEvent.click(field);
		await userEvent.keyboard('lime{Tab}');
		expect(tagsOf(container)).toEqual(['kiwi', 'lime']);
		await expect.poll(() => field.value).toBe('');
	});

	it('moves through the tags, and then gives the keys back to the list', async () => {
		const { container, field } = await setup();
		await userEvent.click(field);
		await userEvent.keyboard('{Escape}{ArrowLeft}');
		expect(activeTag(container)).toBe('kiwi');
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => option('apple')).toBeTruthy();
		expect(container.querySelector('[data-tags-input-tag][data-focused]')).toBeNull();
		await expect
			.poll(() => document.getElementById(field.getAttribute('aria-activedescendant') ?? ''))
			.toBeTruthy();
		await userEvent.keyboard('{Escape}{Backspace}');
		await expect.poll(() => tagsOf(container)).toEqual([]);
	});

	it('gives the states of the field to the input', async () => {
		const required = await setup({ required: true });
		expect(required.field.required).toBe(false);
		await userEvent.click(required.field);
		await userEvent.keyboard('{Escape}{Backspace}');
		await expect.poll(() => required.field.required).toBe(true);
		required.unmount();
		expect((await setup({ disabled: true })).field.disabled).toBe(true);
	});
});

describe.each(['combobox', 'autocomplete'] as const)(
	'TagsInput with a list that writes its input: %s',
	(kind) => {
		it('does not add on blur the text that Escape removed', async () => {
			const { container, field } = await setup({ kind, addOnBlur: true });
			await userEvent.click(field);
			await userEvent.keyboard('ban{Escape}');
			await expect.poll(() => field.value).toBe('');
			await userEvent.keyboard('{Tab}');
			expect(document.activeElement).not.toBe(field);
			expect(tagsOf(container)).toEqual(['kiwi']);
		});

		it('gives the parts the text that Escape removed', async () => {
			const { container, field } = await setup({ kind, required: true });
			const root = container.querySelector<HTMLElement>('[data-tags-input-root]')!;
			await userEvent.click(field);
			await userEvent.keyboard('{Escape}{Backspace}ban');
			await expect.poll(() => field.validationMessage).toBe('Press Enter to add the tag');
			expect(root.dataset.empty).toBeUndefined();

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => root.dataset.empty).toBe('true');
			expect(field.validationMessage).not.toBe('Press Enter to add the tag');
		});

		it('adds a picked option one time, also after a second blur', async () => {
			const { container, field } = await setup({ kind, addOnBlur: true });
			await userEvent.click(field);
			await userEvent.keyboard('man');
			await expect.poll(() => option('mango')).toBeTruthy();
			await userEvent.click(option('mango')!);
			await userEvent.keyboard('{Tab}');
			await userEvent.click(field);
			await userEvent.keyboard('{Tab}');
			expect(tagsOf(container)).toEqual(['kiwi', 'mango']);
			expect(field.getAttribute('aria-invalid')).toBeNull();
		});
	}
);

describe('TagsInput with an Autocomplete', () => {
	it('adds typed texts and items of the list', async () => {
		const { container, field } = await setup({ kind: 'autocomplete' });
		expect(await axeViolations(container)).toBe('');
		await userEvent.click(field);
		await userEvent.keyboard('papaya{Enter}');
		expect(tagsOf(container)).toEqual(['kiwi', 'papaya']);
		await userEvent.keyboard('ban{ArrowDown}{Enter}');
		await expect.poll(() => tagsOf(container)).toEqual(['kiwi', 'papaya', 'banana']);
		await expect.poll(() => field.value).toBe('');
		await userEvent.click(option('mango')!);
		await expect.poll(() => tagsOf(container)).toEqual(['kiwi', 'papaya', 'banana', 'mango']);
	});
});
