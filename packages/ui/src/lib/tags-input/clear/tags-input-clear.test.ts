import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { announcement, renderTagsInput, tagsOf } from '../../test-utils/tags-input.js';

describe('TagsInput.Clear', () => {
	it('removes all of the tags and the text', async () => {
		const { container, field, getByRole, root } = await renderTagsInput({ initial: ['a', 'b'] });
		await userEvent.click(field);
		await userEvent.keyboard('x');
		const clear = getByRole('button', { name: 'Remove all tags' });
		await userEvent.click(clear);
		expect(tagsOf(container)).toEqual([]);
		expect(field.value).toBe('');
		expect(document.activeElement).toBe(field);
		await expect.element(clear).toBeDisabled();
		expect(root.dataset.empty).toBe('true');
		await expect.poll(announcement).toBe('All tags removed');
	});
});
