import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import {
	activeTag,
	announcement,
	paste,
	renderTagsInput,
	tagsOf
} from '../../test-utils/tags-input.js';
import Orphan from './tags-input-orphan-test.svelte';

describe('TagsInput: add', () => {
	it('adds a tag with Enter, and does not submit the form', async () => {
		const onsubmit = vi.fn();
		const onChange = vi.fn();
		const { container, field } = await renderTagsInput({ onsubmit, root: { onChange } });
		await userEvent.click(field);
		await userEvent.keyboard('  svelte {Enter}');
		expect(tagsOf(container)).toEqual(['svelte']);
		expect(field.value).toBe('');
		expect(onChange.mock.calls).toEqual([
			[['svelte'], { reason: 'add', added: ['svelte'], removed: [], previous: [] }]
		]);
		expect(onsubmit).not.toHaveBeenCalled();
		await expect.poll(announcement).toBe('svelte added');
	});

	it('submits the form with Enter when there is no text', async () => {
		const onsubmit = vi.fn();
		const { field } = await renderTagsInput({
			initial: ['a', 'b'],
			root: { name: 'tags' },
			onsubmit
		});
		await userEvent.click(field);
		await userEvent.keyboard('{Enter}');
		expect(onsubmit).toHaveBeenCalledWith([
			['tags', 'a'],
			['tags', 'b']
		]);
	});

	it('adds a tag when the user types the delimiter', async () => {
		const { container, field } = await renderTagsInput();
		await userEvent.click(field);
		await userEvent.keyboard('one,two,th');
		expect(tagsOf(container)).toEqual(['one', 'two']);
		expect(field.value).toBe('th');
	});

	it('keeps the text after a delimiter in the middle', async () => {
		const { container, field } = await renderTagsInput();
		await userEvent.click(field);
		await userEvent.keyboard('onetwo{ArrowLeft}{ArrowLeft}{ArrowLeft},');
		expect(tagsOf(container)).toEqual(['one']);
		expect(field.value).toBe('two');
	});

	it('takes other delimiters, also more than one character', async () => {
		const { container, field } = await renderTagsInput({ root: { delimiters: [' ', '--'] } });
		await userEvent.click(field);
		await userEvent.keyboard('a b--c,d ');
		expect(tagsOf(container)).toEqual(['a', 'b', 'c,d']);
	});

	it('takes only Enter with an empty list of delimiters', async () => {
		const { container, field } = await renderTagsInput({ root: { delimiters: [] } });
		await userEvent.click(field);
		await userEvent.keyboard('a,b{Enter}');
		expect(tagsOf(container)).toEqual(['a,b']);
	});

	it('ignores a delimiter with no text', async () => {
		const { container, field } = await renderTagsInput();
		await userEvent.click(field);
		await userEvent.keyboard(', ,');
		expect(tagsOf(container)).toEqual([]);
		expect(field.value).toBe('');
	});

	it('adds on blur only when it is asked', async () => {
		const first = await renderTagsInput();
		await userEvent.click(first.field);
		await userEvent.keyboard('draft{Tab}');
		expect(tagsOf(first.container)).toEqual([]);
		expect(first.field.value).toBe('draft');
		first.unmount();

		const second = await renderTagsInput({ root: { addOnBlur: true } });
		await userEvent.click(second.field);
		await userEvent.keyboard('draft{Tab}');
		expect(tagsOf(second.container)).toEqual(['draft']);
		expect(second.field.value).toBe('');
	});

	it('keeps the typed text when only the window loses the focus', async () => {
		const { container, field } = await renderTagsInput({ root: { addOnBlur: true } });
		await userEvent.click(field);
		await userEvent.keyboard('ada');
		// The window sends this event, and the field stays the active element.
		field.dispatchEvent(new FocusEvent('blur'));
		expect(tagsOf(container)).toEqual([]);
		expect(field.value).toBe('ada');
	});

	it('pastes a list, with the text that is already there', async () => {
		const { container, field } = await renderTagsInput({ initial: ['b'] });
		await userEvent.click(field);
		await userEvent.keyboard('x');
		expect(paste(field, 'a, b\nc\r\nd\te')).toBe(false);
		await expect.poll(() => tagsOf(container)).toEqual(['b', 'xa', 'c', 'd', 'e']);
		expect(field.value).toBe('');
		await expect.poll(announcement).toBe('4 tags added. b is already in the list');
	});

	it('leaves the paste of one word to the browser', async () => {
		const { field } = await renderTagsInput();
		await userEvent.click(field);
		expect(paste(field, 'one word')).toBe(true);
	});

	it('changes the text with `normalize`', async () => {
		const { container, field } = await renderTagsInput({
			root: { normalize: (tag) => tag.trim().toLowerCase().replace(/^#/, '') }
		});
		await userEvent.click(field);
		await userEvent.keyboard('#News,#{Enter}');
		expect(tagsOf(container)).toEqual(['news']);
	});

	it('does not use a key of an IME composition', async () => {
		const { container, field } = await renderTagsInput();
		await userEvent.click(field);
		const key = (init: KeyboardEventInit) =>
			field.dispatchEvent(
				new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
			);
		const type = (value: string, isComposing: boolean) => {
			field.value = value;
			field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing }));
		};

		field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
		type('にほん,', true);
		expect(key({ key: 'Enter', isComposing: true })).toBe(true);
		expect(key({ key: 'Enter', keyCode: 229 })).toBe(true);
		await expect.poll(() => tagsOf(container)).toEqual([]);
		field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: 'x' }));
		await expect.poll(() => tagsOf(container)).toEqual(['にほん']);
		expect(field.value).toBe('');
	});
});

describe('TagsInput: rejection', () => {
	it('keeps the text of a duplicate and says why', async () => {
		const onReject = vi.fn();
		const { container, field, root, getByTestId } = await renderTagsInput({
			initial: ['a'],
			root: { onReject }
		});
		await userEvent.click(field);
		await userEvent.keyboard('a{Enter}');
		expect(onReject).toHaveBeenCalledWith({
			tag: 'a',
			reason: 'duplicate',
			message: 'a is already in the list'
		});
		expect(tagsOf(container)).toEqual(['a']);
		expect(field.value).toBe('a');
		expect(root.dataset.rejected).toBe('duplicate');
		expect(field.getAttribute('aria-invalid')).toBe('true');
		await expect.element(getByTestId('message')).toMatchTextContent('a is already in the list');
		await expect.poll(announcement).toBe('a is already in the list');

		await userEvent.keyboard('b');
		await expect.poll(() => root.dataset.rejected).toBeUndefined();
		expect(field.hasAttribute('aria-invalid')).toBe(false);
	});

	it('removes the delimiter of a text that is not correct', async () => {
		const { field } = await renderTagsInput({ initial: ['a'] });
		await userEvent.click(field);
		await userEvent.keyboard('a,');
		expect(field.value).toBe('a');
	});

	it('accepts duplicates when it is asked, and removes only the correct one', async () => {
		const { container, field } = await renderTagsInput({
			initial: ['a', 'b'],
			root: { allowDuplicates: true }
		});
		await userEvent.click(field);
		await userEvent.keyboard('a{Enter}');
		expect(tagsOf(container)).toEqual(['a', 'b', 'a']);
		expect(new Set([...container.querySelectorAll('[role=listitem]')].map((t) => t.id)).size).toBe(
			3
		);
		await userEvent.keyboard('{ArrowLeft}{Home}{Delete}');
		expect(tagsOf(container)).toEqual(['b', 'a']);
	});

	it('stops at `max`', async () => {
		const onReject = vi.fn();
		const { container, field } = await renderTagsInput({ root: { max: 2, onReject } });
		await userEvent.click(field);
		paste(field, 'a,b,c,d');
		await expect.poll(() => tagsOf(container)).toEqual(['a', 'b']);
		expect(onReject.mock.calls.map(([rejection]) => rejection)).toEqual([
			{ tag: 'c', reason: 'max', message: 'The limit is 2 tags' },
			{ tag: 'd', reason: 'max', message: 'The limit is 2 tags' }
		]);
	});

	it('names the texts of a paste that did not go in', async () => {
		const onReject = vi.fn();
		const { field, getByTestId } = await renderTagsInput({
			initial: ['a'],
			root: { max: 2, onReject }
		});
		await userEvent.click(field);
		paste(field, 'a,b,c,d,c');
		const message = 'The limit is 2 tags. Not added: c, d';
		await expect.element(getByTestId('message')).toMatchTextContent(message);
		await expect.poll(announcement).toBe(`b added. ${message}`);
		// Each rejection keeps the message of its own tag.
		expect(onReject.mock.calls.map(([rejection]) => rejection.message)).toEqual([
			'a is already in the list',
			'The limit is 2 tags',
			'The limit is 2 tags',
			'The limit is 2 tags'
		]);
	});

	it('names the first five texts of a long paste, and counts the others', async () => {
		const { field, getByTestId } = await renderTagsInput({ root: { validate: () => 'No.' } });
		await userEvent.click(field);
		paste(field, 'a,b,c,d,e,f,g');
		await expect
			.element(getByTestId('message'))
			.toMatchTextContent('No. Not added: a, b, c, d, e +2');
	});

	it('adds no note after a paste that only repeats a tag', async () => {
		const { field, getByTestId } = await renderTagsInput({ initial: ['a'] });
		await userEvent.click(field);
		paste(field, 'b,a');
		await expect
			.poll(() => getByTestId('message').element().textContent)
			.toBe('a is already in the list');
	});

	it('checks a tag with a regular expression, also with the `g` flag', async () => {
		const { container, field } = await renderTagsInput({ root: { validate: /^[a-z]+$/g } });
		await userEvent.click(field);
		await userEvent.keyboard('ab,cd,e1,');
		expect(tagsOf(container)).toEqual(['ab', 'cd']);
		expect(field.value).toBe('e1');
	});

	it('checks a tag with a function that gives the message', async () => {
		const validate = vi.fn((tag: string, tags: string[]) =>
			tag.includes('@') ? tags.length < 1 || 'Only one' : false
		);
		const { container, field, getByTestId } = await renderTagsInput({ root: { validate } });
		await userEvent.click(field);
		await userEvent.keyboard('ada{Enter}');
		await expect.element(getByTestId('message')).toMatchTextContent('ada is not valid');
		await userEvent.keyboard('@x{Enter}');
		expect(tagsOf(container)).toEqual(['ada@x']);
		await userEvent.keyboard('b@x{Enter}');
		await expect.element(getByTestId('message')).toMatchTextContent('Only one');
		expect(validate).toHaveBeenLastCalledWith('b@x', ['ada@x']);
	});
});

describe('TagsInput: keys', () => {
	it('moves through the tags with the arrow keys, and the focus stays in the field', async () => {
		const { container, field } = await renderTagsInput({ initial: ['a', 'b', 'c'] });
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}');
		expect(activeTag(container)).toBe('c');
		expect(field.hasAttribute('data-focused')).toBe(false);
		await userEvent.keyboard('{Home}');
		expect(activeTag(container)).toBe('a');
		await userEvent.keyboard('{ArrowLeft}');
		expect(activeTag(container)).toBe('a');
		await userEvent.keyboard('{End}');
		expect(activeTag(container)).toBe('c');
		await userEvent.keyboard('{ArrowRight}');
		expect(activeTag(container)).toBe(null);
		expect(document.activeElement).toBe(field);
		expect(field.dataset.focused).toBe('true');
	});

	it('goes to the tags only from the start of the text', async () => {
		const { container, field } = await renderTagsInput({ initial: ['a'] });
		await userEvent.click(field);
		await userEvent.keyboard('x{ArrowLeft}');
		expect(activeTag(container)).toBe(null);
		await userEvent.keyboard('{ArrowLeft}');
		expect(activeTag(container)).toBe('a');
		await userEvent.keyboard('y');
		expect(activeTag(container)).toBe(null);
		expect(field.value).toBe('yx');
	});

	it('uses the other arrow keys in a right-to-left page', async () => {
		const { container, field } = await renderTagsInput({ initial: ['a', 'b'], dir: 'rtl' });
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}');
		expect(activeTag(container)).toBe(null);
		await userEvent.keyboard('{ArrowRight}');
		expect(activeTag(container)).toBe('b');
		await userEvent.keyboard('{ArrowRight}');
		expect(activeTag(container)).toBe('a');
		await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
		expect(activeTag(container)).toBe(null);
	});

	it('removes the last tag with Backspace in an empty field', async () => {
		const { container, field } = await renderTagsInput({ initial: ['a', 'b'] });
		await userEvent.click(field);
		await userEvent.keyboard('x{Backspace}');
		expect(tagsOf(container)).toEqual(['a', 'b']);
		await userEvent.keyboard('{Backspace}');
		expect(tagsOf(container)).toEqual(['a']);
		expect(activeTag(container)).toBe(null);
		await expect.poll(announcement).toBe('b removed');
	});

	it('does not remove a tag while the user holds Backspace', async () => {
		const { container, field } = await renderTagsInput({ initial: ['a'] });
		await userEvent.click(field);
		field.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Backspace', repeat: true, bubbles: true })
		);
		expect(tagsOf(container)).toEqual(['a']);
	});

	it.each(['Backspace', 'Delete'])('removes the tag under the arrow keys with %s', async (key) => {
		const { container, field } = await renderTagsInput({ initial: ['a', 'b', 'c'] });
		await userEvent.click(field);
		await userEvent.keyboard(`{ArrowLeft}{ArrowLeft}{${key}}`);
		expect(tagsOf(container)).toEqual(['a', 'c']);
		expect(activeTag(container)).toBe('c');
		await userEvent.keyboard(`{${key}}`);
		expect(activeTag(container)).toBe('a');
		await userEvent.keyboard(`{${key}}`);
		expect(tagsOf(container)).toEqual([]);
		expect(activeTag(container)).toBe(null);
		expect(document.activeElement).toBe(field);
	});

	it('goes back to the field with Escape, and the key stops there', async () => {
		const { container, field } = await renderTagsInput({ initial: ['a'] });
		const outside = vi.fn();
		document.addEventListener('keydown', outside);
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}');
		outside.mockClear();
		await userEvent.keyboard('{Escape}');
		expect(activeTag(container)).toBe(null);
		expect(outside).not.toHaveBeenCalled();
		await userEvent.keyboard('{Escape}');
		expect(outside).toHaveBeenCalledTimes(1);
		document.removeEventListener('keydown', outside);
	});

	it('leaves the tags when the focus leaves the field', async () => {
		const { container, field, root } = await renderTagsInput({ initial: ['a'] });
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}');
		expect(root.dataset.focusWithin).toBe('true');
		await userEvent.keyboard('{Tab}');
		expect(activeTag(container)).toBe(null);
		expect(root.hasAttribute('data-focus-within')).toBe(false);
		expect(document.activeElement?.textContent).toBe('Save');
	});
});

describe('TagsInput: pointer', () => {
	it('puts the arrow keys on the tag that the user presses', async () => {
		const { container, field, getByTestId } = await renderTagsInput({ initial: ['a', 'b'] });
		await userEvent.click(getByTestId('tag-a'), { position: { x: 2, y: 5 } });
		expect(document.activeElement).toBe(field);
		await expect.poll(() => activeTag(container)).toBe('a');
	});

	it.each([
		['the field', '[data-tags-input-input]'],
		['the empty space of the control', '[data-tags-input-control]'],
		['the label', '[data-tags-input-label]']
	])('leaves the tag when the user presses %s', async (_, selector) => {
		const { container, field, getByTestId } = await renderTagsInput({ initial: ['a', 'b', 'c'] });
		await userEvent.click(getByTestId('tag-a'), { position: { x: 2, y: 5 } });
		await expect.poll(() => activeTag(container)).toBe('a');
		// The padding of the control is empty space.
		await userEvent.click(container.querySelector(selector)!, { position: { x: 2, y: 2 } });
		expect(document.activeElement).toBe(field);
		await expect.poll(() => activeTag(container)).toBeNull();
		await userEvent.keyboard('{Backspace}');
		expect(tagsOf(container)).toEqual(['a', 'b']);
	});
});

describe('TagsInput: state', () => {
	it('follows the value of the parent', async () => {
		const { container, field, fixture } = await renderTagsInput({ initial: ['a'] });
		await userEvent.click(field);
		await userEvent.keyboard('b{Enter}');
		expect(fixture.getValue()).toEqual(['a', 'b']);
		fixture.setValue(['z']);
		await expect.poll(() => tagsOf(container)).toEqual(['z']);
		await userEvent.keyboard('{Backspace}');
		expect(fixture.getValue()).toEqual([]);
	});

	it('does not change the array of the parent', async () => {
		const defaultValue = Object.freeze(['a']) as string[];
		const { container, field } = await renderTagsInput({ root: { defaultValue } });
		await userEvent.click(field);
		await userEvent.keyboard('b{Enter}{ArrowLeft}{ArrowLeft}{Delete}');
		expect(tagsOf(container)).toEqual(['b']);
		expect(defaultValue).toEqual(['a']);
	});

	it('goes back to the tags of the start on a form reset', async () => {
		const { container, field, getByRole } = await renderTagsInput({
			root: { defaultValue: ['a'] }
		});
		await userEvent.click(field);
		await userEvent.keyboard('b{Enter}draft');
		await userEvent.click(getByRole('button', { name: 'Reset' }));
		await expect.poll(() => tagsOf(container)).toEqual(['a']);
		expect(field.value).toBe('');
	});

	// A script sends no `input` event: the lists, a reset or the owner of the field write like this.
	it.each([
		['lime', ['lime']],
		['', []]
	])('adds on blur what a script left in the field: "%s"', async (written, tags) => {
		const { container, field } = await renderTagsInput({ root: { addOnBlur: true } });
		await userEvent.click(field);
		await userEvent.keyboard('ban');
		field.value = written;
		await userEvent.keyboard('{Tab}');
		expect(tagsOf(container)).toEqual(tags);
	});

	it('gives the parts the text that a script writes in the field', async () => {
		const { container, field, root } = await renderTagsInput({ root: { required: true } });
		const clear = container.querySelector<HTMLButtonElement>('[data-tags-input-clear]')!;
		const states = () => [root.dataset.empty, field.dataset.empty, clear.disabled];
		await userEvent.click(field);
		await userEvent.keyboard('a');
		await expect.poll(() => field.validationMessage).toBe('Press Enter to add the tag');

		field.value = '';
		await expect.poll(states).toEqual(['true', 'true', true]);
		expect(field.validationMessage).not.toBe('Press Enter to add the tag');

		field.value = 'b';
		await expect.poll(states).toEqual([undefined, undefined, false]);
		expect(field.validationMessage).toBe('Press Enter to add the tag');
	});

	it('asks for a tag in a required field, also when there is only text', async () => {
		const onsubmit = vi.fn();
		const { field, getByRole } = await renderTagsInput({
			root: { required: true, name: 'tags' },
			native: true,
			onsubmit
		});
		expect(field.validity.valueMissing).toBe(true);
		await userEvent.click(field);
		await userEvent.keyboard('a');
		await expect.poll(() => field.validationMessage).toBe('Press Enter to add the tag');
		await userEvent.click(getByRole('button', { name: 'Save' }));
		expect(onsubmit).not.toHaveBeenCalled();
		await userEvent.click(field);
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => field.checkValidity()).toBe(true);
		// With the keyboard: in Firefox, the message of the browser can be over the button.
		(getByRole('button', { name: 'Save' }).element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(onsubmit).toHaveBeenCalledWith([['tags', 'a']]);
	});

	it('does not change anything while it is read-only', async () => {
		const { container, field, root } = await renderTagsInput({
			initial: ['a', 'b'],
			root: { readonly: true, editable: true, name: 'tags' }
		});
		expect(container.querySelector('[data-tags-input-tag-remove]')).toBeNull();
		expect(root.dataset.readonly).toBe('true');
		await userEvent.click(field);
		await userEvent.keyboard('{Backspace}{ArrowLeft}');
		expect(activeTag(container)).toBe('b');
		// A browser that goes to the last page for this key leaves the form.
		const backspace = new KeyboardEvent('keydown', {
			key: 'Backspace',
			bubbles: true,
			cancelable: true
		});
		await userEvent.keyboard('{ArrowRight}');
		expect(field.dispatchEvent(backspace)).toBe(false);
		await userEvent.keyboard('{ArrowLeft}{Delete}{Enter}');
		expect(paste(field, 'x,y')).toBe(true);
		expect(tagsOf(container)).toEqual(['a', 'b']);
		expect(container.querySelectorAll('input[type=hidden]')).toHaveLength(2);
	});

	it('is out of the form and has no controls while it is disabled', async () => {
		const { container, field, root } = await renderTagsInput({
			initial: ['a'],
			root: { disabled: true, name: 'tags' }
		});
		expect(field.disabled).toBe(true);
		expect(root.dataset.disabled).toBe('true');
		expect(container.querySelector('[data-tags-input-tag-remove]')).toBeNull();
		expect(container.querySelectorAll('input[type=hidden]')).toHaveLength(0);
	});

	it('uses the language of LocaleProvider', async () => {
		const { field, getByRole } = await renderTagsInput({ initial: ['a'], locale: 'es-CO' });
		await expect.element(getByRole('button', { name: 'Quitar a' })).toBeInTheDocument();
		await userEvent.click(field);
		await userEvent.keyboard('b{Enter}');
		await expect.poll(announcement).toBe('b agregada');
	});

	it('has no axe violation, with a tag under the arrow keys too', async () => {
		const { container, field } = await renderTagsInput({ initial: ['a', 'b'] });
		expect(await axeViolations(container)).toBe('');
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}');
		expect(await axeViolations(container)).toBe('');
	});

	it('leaves nothing after the unmount', async () => {
		const { field, unmount } = await renderTagsInput({ initial: ['a'], root: { addOnBlur: true } });
		await userEvent.click(field);
		await userEvent.keyboard('b');
		await unmount();
		expect(document.querySelector('[data-tags-input-root]')).toBeNull();
	});

	it.each([
		['Label', 'TagsInput.Root'],
		['Control', 'TagsInput.Root'],
		['Tags', 'TagsInput.Root'],
		['TagRemove', 'TagsInput.Root'],
		['Input', 'TagsInput.Root'],
		['Clear', 'TagsInput.Root'],
		['Tag', 'TagsInput.Tags']
	] as const)('says where %s must be', async (part, parent) => {
		await expect(render(Orphan, { props: { part } })).rejects.toThrow(
			`TagsInput.${part} must be used inside a ${parent}`
		);
	});
});

describe('TagsInput: the details of a change', () => {
	it('gives the tags that came and went, and an undo is one write', async () => {
		const onChange = vi.fn();
		const { container, field, fixture } = await renderTagsInput({
			initial: ['a', 'b', 'a'],
			root: { onChange, editable: true, allowDuplicates: true }
		});
		const last = () => onChange.mock.lastCall;
		const change = (reason: string, added: string[], removed: string[], previous: string[]) => ({
			reason,
			added,
			removed,
			previous
		});
		await userEvent.click(field);

		await userEvent.keyboard('{Backspace}');
		expect(last()).toEqual([['a', 'b'], change('remove', [], ['a'], ['a', 'b', 'a'])]);

		await userEvent.keyboard('{ArrowLeft}{Enter}');
		await userEvent.keyboard('{Backspace}c{Enter}');
		expect(last()).toEqual([['a', 'c'], change('edit', ['c'], ['b'], ['a', 'b'])]);

		container.querySelector<HTMLElement>('[data-tags-input-clear]')!.click();
		expect(last()).toEqual([[], change('clear', [], ['a', 'c'], ['a', 'c'])]);

		const { previous } = last()![1];
		fixture.setValue(previous);
		await expect.poll(() => tagsOf(container)).toEqual(['a', 'c']);
	});
});

describe('TagsInput: a change that the parent does not take', () => {
	const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

	/** A field whose parent answers each change with the list that `answer` gives. */
	async function mount(answer: (next: string[], previous: string[]) => string[]) {
		// The region of the page keeps the text of the test before.
		document.querySelector('[data-live-announcer]')?.remove();
		const screen = await renderTagsInput({
			initial: ['a', 'b'],
			root: {
				editable: true,
				onChange: (next, { previous }) => screen.fixture.setValue(answer(next, previous))
			}
		});
		await userEvent.click(screen.field);
		return { container: screen.container, field: screen.field };
	}

	it.each([
		['an added tag', () => userEvent.keyboard('c{Enter}')],
		['pasted tags', async (field: HTMLInputElement) => void paste(field, 'c, d')],
		['an edited tag', () => userEvent.keyboard('{ArrowLeft}{Enter}{Backspace}c{Enter}')],
		['a removed tag', () => userEvent.keyboard('{Backspace}')],
		[
			'a cleared list',
			async (field: HTMLInputElement) =>
				field
					.closest('[data-tags-input-root]')!
					.querySelector<HTMLElement>('[data-tags-input-clear]')!
					.click()
		]
	])('says nothing about %s when the parent writes the old tags back', async (_, change) => {
		const { container, field } = await mount((_, previous) => previous);
		await change(field);
		await settle();
		expect(tagsOf(container)).toEqual(['a', 'b']);
		expect(announcement()).toBe('');
	});

	it('names only the pasted tags that the parent keeps', async () => {
		const { field } = await mount((next) => next.slice(0, 3));
		paste(field, 'c, d');
		await expect.poll(announcement).toBe('c added');
	});

	it('still says why a part was refused, without the part that the parent took back', async () => {
		const { field } = await mount((_, previous) => previous);
		paste(field, 'c, a');
		await expect.poll(announcement).toContain('a');
		expect(announcement()).not.toContain('c added');
	});

	it('announces a change that the parent takes in a different order', async () => {
		const { field } = await mount((next) => [...next].reverse());
		await userEvent.keyboard('c{Enter}');
		await expect.poll(announcement).toBe('c added');
		field.focus();
		await userEvent.keyboard('{Backspace}');
		await expect.poll(announcement).toBe('a removed');
	});
});

describe('TagsInput.Root: the capture handlers of the consumer', () => {
	it('run together with ours', async () => {
		const names = ['keydown', 'input', 'compositionend', 'paste', 'blur', 'pointerdown'];
		const calls = vi.fn((event: Event) => event.type);
		const handlers = Object.fromEntries(names.map((name) => [`on${name}capture`, calls]));
		const { container, field } = await renderTagsInput({ root: { ...handlers, addOnBlur: true } });
		await userEvent.click(field);
		await userEvent.keyboard('a{Enter}');
		paste(field, 'b,c');
		field.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
		await userEvent.keyboard('d');
		field.blur();
		expect(new Set(calls.mock.results.map(({ value }) => value))).toEqual(new Set(names));
		await expect.poll(() => tagsOf(container)).toEqual(['a', 'b', 'c', 'd']);
	});

	it('can prevent the tag of a key and of a paste', async () => {
		const prevent = (event: Event) => {
			if (!(event instanceof KeyboardEvent) || event.key === 'Enter') event.preventDefault();
		};
		const { container, field } = await renderTagsInput({
			root: { onkeydowncapture: prevent, onpastecapture: prevent }
		});
		await userEvent.click(field);
		await userEvent.keyboard('a{Enter}');
		paste(field, 'b,c');
		expect(tagsOf(container)).toEqual([]);
		expect(field.value).toBe('a');
	});
});
