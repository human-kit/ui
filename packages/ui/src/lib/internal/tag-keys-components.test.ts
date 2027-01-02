import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComboBoxFixture from '../combobox/root/combobox-multiselect-test.svelte';
import { activeTag, renderTagsInput, tagsOf } from '../test-utils/tags-input.js';

// One table of keys for the two components that have tags beside a text field. It runs left to
// right and right to left, where the two horizontal arrows change places.

const TAGS = ['apple', 'banana', 'cherry'];

type Field = {
	input: HTMLInputElement;
	tags: () => string[];
	marked: () => string | null;
};

const components: Record<string, (readonly: boolean, dir: 'ltr' | 'rtl') => Promise<Field>> = {
	async ComboBox(readonly, dir) {
		const { container } = await render(ComboBoxFixture, { props: { value: [...TAGS], readonly } });
		(container as HTMLElement).dir = dir;
		return {
			input: container.querySelector<HTMLInputElement>('[role="combobox"]')!,
			tags: () =>
				[...container.querySelectorAll('[data-tag-id]')].map((tag) => tag.textContent!.trim()),
			marked: () =>
				container.querySelector('[data-tag-id][data-focused]')?.textContent!.trim() ?? null
		};
	},
	async TagsInput(readonly, dir) {
		const { container, field } = await renderTagsInput({
			initial: [...TAGS],
			root: { readonly },
			dir
		});
		return { input: field, tags: () => tagsOf(container), marked: () => activeTag(container) };
	}
};

/** `←` is the arrow to the tag before, and `→` the one to the tag after. */
const cases: [keys: string, tags: string[], marked: string | null][] = [
	['←', TAGS, 'cherry'],
	['←←', TAGS, 'banana'],
	['←←←←', TAGS, 'apple'],
	['←→', TAGS, null],
	['←←→', TAGS, 'cherry'],
	['←{Home}', TAGS, 'apple'],
	['←{Home}{End}', TAGS, 'cherry'],
	['←x', TAGS, null],
	['←{Backspace}', ['apple', 'banana'], 'banana'],
	['←←{Delete}', ['apple', 'cherry'], 'cherry'],
	['←{Home}{Backspace}', ['banana', 'cherry'], 'banana'],
	['←{Backspace}{Backspace}{Backspace}', [], null],
	['{Backspace}', ['apple', 'banana'], null],
	['←{Shift}', TAGS, 'cherry'],
	// A shortcut is not for the tags.
	['←{Control>}←{/Control}', TAGS, 'cherry'],
	['←{Control>}{Backspace}{/Control}', TAGS, 'cherry'],
	['{Control>}←{/Control}', TAGS, null],
	['{Control>}{Backspace}{/Control}', TAGS, null],
	['{Shift>}←{/Shift}', TAGS, null]
];

/** A read-only field marks its tags, and keeps them. */
const readonlyCases: typeof cases = [
	['←', TAGS, 'cherry'],
	['←←{Delete}', TAGS, 'banana'],
	['←{Backspace}', TAGS, 'cherry'],
	['{Backspace}', TAGS, null]
];

describe.each(Object.entries(components))('the keys of the tags of %s', (_, mount) => {
	describe.each(['ltr', 'rtl'] as const)('%s', (dir) => {
		const keys = (text: string) =>
			text
				.replaceAll('←', dir === 'ltr' ? '{ArrowLeft}' : '{ArrowRight}')
				.replaceAll('→', dir === 'ltr' ? '{ArrowRight}' : '{ArrowLeft}');

		async function run(readonly: boolean, [text, tags, marked]: (typeof cases)[number]) {
			const field = await mount(readonly, dir);
			await expect.poll(field.tags).toEqual(TAGS);
			field.input.focus();
			await userEvent.keyboard(keys(text));
			await expect.poll(field.tags).toEqual(tags);
			expect(field.marked()).toBe(marked);
			const active = field.input.getAttribute('aria-activedescendant');
			expect(active && document.getElementById(active)!.textContent!.trim()).toBe(marked);
		}

		it.each(cases)('%s', (...row) => run(false, row));

		it.each(readonlyCases)('read-only: %s', (...row) => run(true, row));

		it('does not remove a tag while the user holds Backspace in the empty field', async () => {
			const field = await mount(false, dir);
			field.input.focus();
			const event = new KeyboardEvent('keydown', {
				key: 'Backspace',
				repeat: true,
				bubbles: true,
				cancelable: true
			});
			field.input.dispatchEvent(event);
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(field.tags()).toEqual(TAGS);
		});

		it('stays in the text while the caret is not at its start', async () => {
			const field = await mount(false, dir);
			field.input.focus();
			await userEvent.keyboard('ab');
			field.input.setSelectionRange(1, 1);
			await userEvent.keyboard(keys('←'));
			expect(field.marked()).toBeNull();
		});
	});
});
