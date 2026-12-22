import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { activeTag, announcement, renderTagsInput, tagsOf } from '../../test-utils/tags-input.js';

const editField = (container: Element) =>
	container.querySelector<HTMLInputElement>('[data-tags-input-edit]');

function setup(initial = ['a', 'b', 'c'], props = {}) {
	return renderTagsInput({ initial, root: { editable: true, ...props } });
}

describe('TagsInput.Tag', () => {
	it('is the same element after an edit', async () => {
		const { container, field, getByTestId } = setup(['a', 'b'], { allowDuplicates: true });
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
		const { container } = setup(['a', 'b', 'a'], { allowDuplicates: true });
		const [first, , last] = container.querySelectorAll('[data-tags-input-tag]');
		first.querySelector('button')!.click();
		await expect.poll(() => first.isConnected).toBe(false);
		expect(tagsOf(container)).toEqual(['b', 'a']);
		expect(last.isConnected).toBe(true);
	});

	it('marks the tag that is already in the list until the text changes', async () => {
		const { container, field, getByTestId } = renderTagsInput({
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
		const { container, field } = setup(['a'], { editable: false });
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}{Enter}{F2}');
		expect(editField(container)).toBeNull();
	});

	it.each(['Enter', 'F2'])('starts with %s and ends with Enter', async (key) => {
		const onsubmit = vi.fn();
		const { container, field } = renderTagsInput({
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
		const { container, getByTestId, getByRole } = setup();
		await userEvent.dblClick(getByTestId('tag-a'), { position: { x: 2, y: 5 } });
		await expect.poll(() => document.activeElement).toBe(editField(container));
		await userEvent.keyboard('alpha');
		await userEvent.click(getByRole('button', { name: 'After' }));
		expect(tagsOf(container)).toEqual(['alpha', 'b', 'c']);
		expect(activeTag(container)).toBe(null);
	});

	it('cancels with Escape, and the key stops there', async () => {
		const { container, field, fixture } = setup();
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
		const { container, field, fixture, getByTestId } = setup();
		await userEvent.click(field);
		await userEvent.keyboard('{ArrowLeft}{Enter}');
		await expect.poll(() => editField(container)).toBeTruthy();
		await userEvent.keyboard('a{Enter}');
		expect(editField(container)!.getAttribute('aria-invalid')).toBe('true');
		await expect.element(getByTestId('message')).toHaveTextContent('a is already in the list');
		// A blur puts the old text back.
		await userEvent.keyboard('{Tab}');
		await expect.poll(() => editField(container)).toBeNull();
		expect(fixture.getValue()).toEqual(['a', 'b', 'c']);
	});

	it('accepts the same text, and keeps the order of a list at its limit', async () => {
		const { container, field, fixture } = setup(['a', 'b'], { max: 2 });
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
		const { container, field, fixture } = setup();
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
