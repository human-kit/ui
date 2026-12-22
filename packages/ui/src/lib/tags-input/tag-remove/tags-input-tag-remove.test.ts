import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { renderTagsInput, tagsOf } from '../../test-utils/tags-input.js';

describe('TagsInput.TagRemove', () => {
	it('removes its tag, and the focus stays in the text field', async () => {
		const { container, field, getByRole } = renderTagsInput({ initial: ['a', 'b'] });
		await userEvent.click(field);
		await userEvent.click(getByRole('button', { name: 'Remove a', exact: true }));
		expect(tagsOf(container)).toEqual(['b']);
		expect(document.activeElement).toBe(field);
	});

	it('does not open the keyboard of a phone when the text field has no focus', async () => {
		const { container, field, getByRole } = renderTagsInput({ initial: ['a', 'b'] });
		await userEvent.click(getByRole('button', { name: 'Remove a', exact: true }));
		expect(tagsOf(container)).toEqual(['b']);
		expect(document.activeElement).not.toBe(field);
	});

	it('gives the focus to the text field when the button had it', async () => {
		const { field, getByRole } = renderTagsInput({ initial: ['a', 'b'] });
		(getByRole('button', { name: 'Remove a', exact: true }).element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(document.activeElement).toBe(field);
	});
});
