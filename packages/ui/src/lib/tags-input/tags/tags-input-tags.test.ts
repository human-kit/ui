import { describe, expect, it } from 'vitest';
import { tick } from 'svelte';
import { renderTagsInput, tagsOf } from '../../test-utils/tags-input.js';

describe('TagsInput.Tags', () => {
	it('is a list with a name, only while there is a tag', async () => {
		const { container, fixture, getByRole } = renderTagsInput({ initial: ['a', 'b'] });
		await expect.element(getByRole('list', { name: 'Tags' })).toBeInTheDocument();
		fixture.setValue([]);
		await tick();
		expect(container.querySelector('[role=list]')).toBeNull();
	});

	it('keeps the element of a tag when the others change', async () => {
		const { container, fixture, getByTestId } = renderTagsInput({ initial: ['a', 'b'] });
		const tag = getByTestId('tag-b').element();
		const { id } = tag;
		fixture.setValue(['b', 'c', 'a']);
		await tick();
		expect(tagsOf(container)).toEqual(['b', 'c', 'a']);
		expect(getByTestId('tag-b').element()).toBe(tag);
		expect(tag.id).toBe(id);
	});
});
