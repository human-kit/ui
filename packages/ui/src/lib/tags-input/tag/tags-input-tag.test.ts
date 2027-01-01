import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { activeTag, announcement, renderTagsInput, tagsOf } from '../../test-utils/tags-input.js';

const editField = (container: Element) =>
	container.querySelector<HTMLInputElement>('[data-tags-input-edit]');

async function setup(initial = ['a', 'b', 'c'], props = {}) {
	return await renderTagsInput({ initial, root: { editable: true, ...props } });
}

describe('TagsInput.Tag', () => {
	it('is the same element after an edit', async () => {
		const { container, field, getByTestId } = await setup(['a', 'b'], { allowDuplicates: true });
		const tag = getByTestId('tag-b').element();
		const { id } = tag;
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}{Enter}');
		await expect.poll(() => editField(container)).toBeTruthy();
		await userEvent.keyboard('a{Enter}');
		expect(tagsOf(container)).toEqual(['a', 'a']);
		expect(container.querySelectorAll('[data-tags-input-tag]')[1]).toBe(tag);
		expect(tag.id).toBe(id);
		expect(container.querySelector('[data-entering], [data-exiting]')).toBeNull();
	});

	it('removes the tag of the button when a different one has the same text', async () => {
		const { container } = await setup(['a', 'b', 'a'], { allowDuplicates: true });
		const [first, , last] = container.querySelectorAll('[data-tags-input-tag]');
		first.querySelector('button')!.click();
		await expect.poll(() => first.isConnected).toBe(false);
		expect(tagsOf(container)).toEqual(['b', 'a']);
		expect(last.isConnected).toBe(true);
	});

	it('comes in and goes out with a transition', async () => {
		const styles = document.createElement('style');
		styles.textContent = `
			[data-tags-input-tag] { transition: opacity 100ms linear; }
			[data-tags-input-tag]:is([data-starting-style], [data-ending-style]) { opacity: 0; }`;
		document.head.append(styles);
		try {
			const { container, field, getByTestId } = await renderTagsInput({ initial: ['a'] });
			const opacity = (tag: Element) => Number(getComputedStyle(tag).opacity);
			expect(opacity(getByTestId('tag-a').element())).toBe(1);
			await userEvent.type(field, 'b');
			field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
			flushSync();
			const tag = getByTestId('tag-b').element();
			expect(tag.hasAttribute('data-starting-style')).toBe(true);
			// This read is the first style of the tag, and it must be the one of the start.
			expect(opacity(tag)).toBe(0);
			await expect.poll(() => opacity(tag)).toBe(1);
			expect(tag.hasAttribute('data-starting-style')).toBe(false);
			await expect.poll(() => tag.hasAttribute('data-entering')).toBe(false);
			await userEvent.keyboard('{Backspace}');
			expect(tagsOf(container)).toEqual(['a']);
			await expect.poll(() => tag.isConnected).toBe(false);
		} finally {
			styles.remove();
		}
	});

	it('marks the tag that is already in the list until the text changes', async () => {
		const { container, field, getByTestId } = await renderTagsInput({
			initial: ['a', 'b'],
			tagClass: 'moving-tag'
		});
		const tag = getByTestId('tag-b').element();
		const marked = () => [...container.querySelectorAll('[data-duplicate]')];
		await userEvent.type(field, 'b{Enter}');
		expect(marked()).toEqual([tag]);
		const [first] = tag.getAnimations();
		await userEvent.keyboard('{Enter}');
		expect(marked()).toEqual([tag]);
		// The second one starts the animation again.
		expect(tag.getAnimations()[0]).not.toBe(first);
		await userEvent.keyboard('c');
		expect(marked()).toEqual([]);
	});
});

describe('TagsInput.Tag: edit', () => {
	it('does not start an edit without `editable`', async () => {
		const { container, field } = await setup(['a'], { editable: false });
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}{Enter}{F2}');
		expect(editField(container)).toBeNull();
	});

	it.each(['Enter', 'F2'])('starts with %s and ends with Enter', async (key) => {
		const onsubmit = vi.fn();
		const { container, field } = await renderTagsInput({
			initial: ['a', 'b', 'c'],
			root: { editable: true },
			onsubmit
		});
		await userEvent.click(field);
		await userEvent.keyboard(`{ArrowLeft}{ArrowLeft}{${key}}`);
		await expect.poll(() => document.activeElement).toBe(editField(container));
		expect(editField(container)!.getAttribute('aria-label')).toBe('Edit b');
		expect(await axeViolations(container)).toBe('');
		await userEvent.keyboard('bee{Enter}');
		expect(tagsOf(container)).toEqual(['a', 'bee', 'c']);
		expect(document.activeElement).toBe(field);
		await expect.poll(() => activeTag(container)).toBe('bee');
		await expect.poll(announcement).toBe('b changed to bee');
		expect(onsubmit).not.toHaveBeenCalled();
	});

	it('starts with a double click and ends when the focus leaves', async () => {
		const { container, getByTestId, getByRole } = await setup();
		await userEvent.dblClick(getByTestId('tag-a'), { position: { x: 2, y: 5 } });
		await expect.poll(() => document.activeElement).toBe(editField(container));
		await userEvent.keyboard('alpha');
		await userEvent.click(getByRole('button', { name: 'After' }));
		expect(tagsOf(container)).toEqual(['alpha', 'b', 'c']);
		expect(activeTag(container)).toBe(null);
	});

	it('cancels with Escape, and the key stops there', async () => {
		const { container, field, fixture } = await setup();
		const outside = vi.fn();
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}{Enter}');
		await expect.poll(() => editField(container)).toBeTruthy();
		await userEvent.keyboard('zzz');
		document.addEventListener('keydown', outside);
		await userEvent.keyboard('{Escape}');
		document.removeEventListener('keydown', outside);
		expect(outside).not.toHaveBeenCalled();
		expect(fixture.getValue()).toEqual(['a', 'b', 'c']);
		expect(activeTag(container)).toBe('c');
		expect(document.activeElement).toBe(field);
	});

	it('keeps the edit field open for a text that is not correct', async () => {
		const { container, field, fixture, getByTestId } = await setup();
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}{Enter}');
		await expect.poll(() => editField(container)).toBeTruthy();
		await userEvent.keyboard('a{Enter}');
		expect(editField(container)!.getAttribute('aria-invalid')).toBe('true');
		await expect.element(getByTestId('message')).toMatchTextContent('a is already in the list');
		// A blur puts the old text back.
		await userEvent.keyboard('{Tab}');
		await expect.poll(() => editField(container)).toBeNull();
		expect(fixture.getValue()).toEqual(['a', 'b', 'c']);
	});

	it.each([
		['a', 'duplicate', 'a is already in the list'],
		['1', 'invalid', '1 is not valid']
	])('says why it drops the edit "%s" when the focus leaves', async (text, reason, message) => {
		const onReject = vi.fn();
		const { container, root, field, getByTestId, getByRole } = await setup(['a', 'b'], {
			validate: /^[a-z]+$/,
			onReject
		});
		await userEvent.dblClick(getByTestId('tag-b'), { position: { x: 2, y: 5 } });
		await expect.poll(() => document.activeElement).toBe(editField(container));
		await userEvent.keyboard(text);
		await userEvent.click(getByRole('button', { name: 'After' }));
		expect(editField(container)).toBeNull();
		expect(tagsOf(container)).toEqual(['a', 'b']);
		await expect.element(getByTestId('message')).toMatchTextContent(message);
		expect(root.dataset.rejected).toBe(reason);
		expect(onReject).toHaveBeenCalledExactlyOnceWith({ tag: text, reason, message });
		await expect.poll(announcement).toBe(message);
		// The next text takes the message away, as after a new tag.
		await userEvent.type(field, 'c');
		await expect.poll(() => root.dataset.rejected).toBeUndefined();
	});

	it('keeps the edit open when only the window loses the focus', async () => {
		const { container, fixture, getByTestId } = await setup();
		await userEvent.dblClick(getByTestId('tag-a'), { position: { x: 2, y: 5 } });
		await expect.poll(() => document.activeElement).toBe(editField(container));
		await userEvent.keyboard('al');
		// The window sends this event, and the edit field stays the active element.
		editField(container)!.dispatchEvent(new FocusEvent('blur'));
		flushSync();
		expect(editField(container)?.value).toBe('al');
		expect(fixture.getValue()).toEqual(['a', 'b', 'c']);
	});

	it('does not report a change when `normalize` gives the old text back', async () => {
		const onChange = vi.fn();
		const { container, field } = await setup(['a'], {
			normalize: (tag: string) => tag.trim().toLowerCase(),
			onChange
		});
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}{Enter}');
		await expect.poll(() => editField(container)).toBeTruthy();
		await userEvent.keyboard('A {Enter}');
		expect(editField(container)).toBeNull();
		expect(tagsOf(container)).toEqual(['a']);
		expect(onChange).not.toHaveBeenCalled();
	});

	it('accepts the same text, and keeps the order of a list at its limit', async () => {
		const { container, field, fixture } = await setup(['a', 'b'], { max: 2 });
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}{Home}{Enter}');
		await expect.poll(() => editField(container)?.value).toBe('a');
		await userEvent.keyboard('{Enter}');
		expect(editField(container)).toBeNull();
		expect(fixture.getValue()).toEqual(['a', 'b']);
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => editField(container)).toBeTruthy();
		await userEvent.keyboard('z{Enter}');
		expect(fixture.getValue()).toEqual(['z', 'b']);
	});

	it('removes the tag when the text is empty, and splits a text with a delimiter', async () => {
		const { container, field, fixture } = await setup();
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}{Enter}');
		await expect.poll(() => editField(container)).toBeTruthy();
		await userEvent.keyboard('{Backspace}{Enter}');
		expect(fixture.getValue()).toEqual(['a', 'b']);
		expect(activeTag(container)).toBe('b');
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => editField(container)).toBeTruthy();
		await userEvent.keyboard('x,y{Enter}');
		expect(fixture.getValue()).toEqual(['a', 'x', 'y']);
	});
});
