import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { activeTag, renderTagsInput, tagsOf } from '../../test-utils/tags-input.js';

describe('TagsInput.Tags', () => {
	it('is a list with a name, only while there is a tag', async () => {
		const { container, fixture, getByRole } = await renderTagsInput({ initial: ['a', 'b'] });
		await expect.element(getByRole('list', { name: 'Tags' })).toBeInTheDocument();
		fixture.setValue([]);
		await expect.poll(() => container.querySelector('[role=list]')).toBeNull();
	});

	it('keeps the element of a tag when the others change', async () => {
		const { container, fixture, getByTestId } = await renderTagsInput({ initial: ['a', 'b'] });
		const tag = getByTestId('tag-b').element();
		const { id } = tag;
		fixture.setValue(['b', 'c', 'a']);
		await tick();
		expect(tagsOf(container)).toEqual(['b', 'c', 'a']);
		expect(getByTestId('tag-b').element()).toBe(tag);
		expect(tag.id).toBe(id);
	});

	it.each([
		['the first', ['b', 'a'], 2],
		['the last', ['a', 'b'], 0]
	])('knows that %s of two equal tags went away', async (_, next, rest) => {
		const { container, fixture } = await renderTagsInput({
			initial: ['a', 'b', 'a'],
			root: { allowDuplicates: true }
		});
		const before = [...container.querySelectorAll('[data-tags-input-tag]')];
		fixture.setValue(next);
		await expect.poll(() => container.querySelectorAll('[data-tags-input-tag]').length).toBe(2);
		const after = [...container.querySelectorAll('[data-tags-input-tag]')];
		expect(after[next.indexOf('a')]).toBe(before[rest]);
		expect(after[next.indexOf('b')]).toBe(before[1]);
	});

	it('keeps a tag that goes out in its place until its motion ends', async () => {
		const onsubmit = vi.fn();
		const { container, field, getByTestId, getByRole } = await renderTagsInput({
			initial: ['a', 'b', 'c'],
			root: { name: 'tag', max: 3 },
			tagClass: 'moving-tag',
			onsubmit
		});
		// The test ends the motion: a slow browser must not end it before the checks.
		container.style.setProperty('--moving-time', '60s');
		// The first render has no motion.
		expect(container.querySelector('[data-entering]')).toBeNull();
		const tag = getByTestId('tag-b').element() as HTMLElement;
		tag.querySelector('button')!.click();
		await userEvent.type(field, 'd{Enter}');
		expect(tag.getAttribute('data-exiting')).toBe('true');
		expect(tag.inert).toBe(true);
		expect(tag.previousElementSibling).toBe(getByTestId('tag-a').element());
		expect(tag.nextElementSibling).toBe(getByTestId('tag-c').element());
		// It does not count for `max`, and the keys and the form ignore it.
		expect(tagsOf(container)).toEqual(['a', 'c', 'd']);
		expect(getByTestId('tag-d').element().getAttribute('data-entering')).toBe('true');
		await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}');
		expect(activeTag(container)).toBe('a');
		await getByRole('button', { name: 'Save' }).click();
		expect(onsubmit).toHaveBeenCalledWith([
			['tag', 'a'],
			['tag', 'c'],
			['tag', 'd']
		]);
		expect(tag.isConnected).toBe(true);
		for (const animation of container.getAnimations({ subtree: true })) animation.finish();
		await expect.poll(() => tag.isConnected).toBe(false);
		await expect.poll(() => container.querySelector('[data-entering]')).toBeNull();
	});

	it('stays until the last tag is gone', async () => {
		const { container, fixture, unmount } = await renderTagsInput({
			initial: ['a', 'b'],
			tagClass: 'moving-tag'
		});
		fixture.setValue([]);
		await tick();
		expect(container.querySelectorAll('[data-exiting]')).toHaveLength(2);
		await expect.poll(() => container.querySelector('[role=list]')).toBeNull();
		// The field goes away at once, also in the middle of an exit.
		fixture.setValue(['c']);
		await tick();
		fixture.setValue([]);
		await tick();
		unmount();
		expect(container.querySelector('[data-tags-input-tag]')).toBeNull();
	});
});
