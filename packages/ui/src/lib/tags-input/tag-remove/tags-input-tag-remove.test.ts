import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { flushSync } from 'svelte';
import { movedTap } from '../../test-utils/moved-tap.js';
import { activeTag, renderTagsInput, tagsOf } from '../../test-utils/tags-input.js';

describe('TagsInput.TagRemove', () => {
	it('removes its tag, and the focus stays in the text field', async () => {
		const { container, field, getByRole } = await renderTagsInput({ initial: ['a', 'b'] });
		await userEvent.click(field);
		await userEvent.click(getByRole('button', { name: 'Remove a', exact: true }));
		expect(tagsOf(container)).toEqual(['b']);
		expect(document.activeElement).toBe(field);
	});

	it('does not open the keyboard of a phone when the text field has no focus', async () => {
		const { container, field, getByRole } = await renderTagsInput({ initial: ['a', 'b'] });
		await userEvent.click(getByRole('button', { name: 'Remove a', exact: true }));
		expect(tagsOf(container)).toEqual(['b']);
		expect(document.activeElement).not.toBe(field);
	});

	it('gives the focus to the text field when the button had it', async () => {
		const { field, getByRole } = await renderTagsInput({ initial: ['a', 'b'] });
		(getByRole('button', { name: 'Remove a', exact: true }).element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		expect(document.activeElement).toBe(field);
	});

	describe('a tap on the tag that the browser moves to the button', () => {
		async function twoTags() {
			const screen = await renderTagsInput({ initial: ['a', 'b'], root: { editable: true } });
			const button = (label: string) =>
				screen.getByRole('button', { name: `Remove ${label}`, exact: true }).element();
			return { ...screen, button, tag: (value: string) => screen.getByTestId(`tag-${value}`) };
		}

		it.each(['the text', 'the button'])(
			'is a tap on the tag, when the press goes to %s',
			async (target) => {
				const { container, button, tag } = await twoTags();
				const under = tag('a').element();
				movedTap(under, button('a'), { pressTarget: target === 'the text' ? under : button('a') });
				flushSync();
				expect(tagsOf(container)).toEqual(['a', 'b']);
				expect(activeTag(container)).toBe('a');
			}
		);

		it('removes nothing when the finger was on the tag beside', async () => {
			const { container, button, tag } = await twoTags();
			movedTap(tag('b').element(), button('a'));
			flushSync();
			expect(tagsOf(container)).toEqual(['a', 'b']);
			expect(activeTag(container)).toBe(null);
		});

		it('starts the edit of the tag after two taps', async () => {
			const { container, button, tag } = await twoTags();
			const under = tag('a').element();
			movedTap(under, button('a'));
			movedTap(under, button('a'), { detail: 2 });
			button('a').dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 }));
			flushSync();
			expect(container.querySelector<HTMLInputElement>('[data-tags-input-edit]')?.value).toBe('a');
		});

		it('keeps the press of the browser beside the button, outside the tags', async () => {
			const { container, button, getByTestId } = await twoTags();
			movedTap(getByTestId('control').element(), button('a'));
			flushSync();
			expect(tagsOf(container)).toEqual(['b']);
		});

		it('does not stop a click from a key or from a screen reader', async () => {
			const { container, button, tag } = await twoTags();
			movedTap(tag('a').element(), button('a'), { detail: 0 });
			flushSync();
			expect(tagsOf(container)).toEqual(['b']);
		});

		it('does not stop a click that comes after the click of the press', async () => {
			const { container, button, tag, field } = await twoTags();
			movedTap(tag('a').element(), field);
			await new Promise((resolve) => setTimeout(resolve));
			button('a').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
			flushSync();
			expect(tagsOf(container)).toEqual(['b']);
		});
	});
});
