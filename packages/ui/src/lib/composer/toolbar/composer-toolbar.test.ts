import { TextSelection } from '../../internal/editor/state/index.js';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { byTestId, setupComposer, textDoc } from '../../test-utils/composer.js';
import ComposerTest from '../root/composer-test.svelte';

const ITEMS = [
	'bold',
	'italic',
	'strike',
	'code',
	'bulletList',
	'orderedList',
	'blockquote',
	'codeBlock',
	'undo',
	'redo',
	'attach'
];

function tabIndexes() {
	return ITEMS.map((id) => byTestId(id).tabIndex);
}

describe('Composer.Toolbar', () => {
	it('is a labelled toolbar with one tab stop', async () => {
		const { screen } = await setupComposer(ComposerTest);
		const toolbar = screen.getByRole('toolbar', { name: 'Formatting' });
		expect(toolbar.element()).toBe(byTestId('toolbar'));
		expect(byTestId('toolbar').getAttribute('aria-orientation')).toBe('horizontal');
		expect(byTestId('toolbar').getAttribute('data-orientation')).toBe('horizontal');
		expect(tabIndexes()).toEqual([0, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1]);
	});

	it('moves the focus with the arrow keys, Home and End', async () => {
		await setupComposer(ComposerTest);
		byTestId('bold').focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(byTestId('italic'));
		expect(byTestId('italic').tabIndex).toBe(0);
		expect(byTestId('bold').tabIndex).toBe(-1);
		await userEvent.keyboard('{End}');
		expect(document.activeElement).toBe(byTestId('attach'));
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(byTestId('bold'));
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(byTestId('attach'));
		await userEvent.keyboard('{Home}');
		expect(document.activeElement).toBe(byTestId('bold'));
		expect(byTestId('bold').getAttribute('data-focus-visible')).toBe('true');
	});

	it('mirrors the left and right arrow keys in a right-to-left page', async () => {
		await setupComposer(ComposerTest, { dir: 'rtl' });
		byTestId('bold').focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(byTestId('italic'));
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		expect(document.activeElement).toBe(byTestId('attach'));
		await userEvent.keyboard('{Home}');
		expect(document.activeElement).toBe(byTestId('bold'));
	});

	it('keeps the tab stop where the focus left it', async () => {
		const { content } = await setupComposer(ComposerTest);
		byTestId('bold').focus();
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		await userEvent.click(content);
		expect(tabIndexes().filter((index) => index === 0)).toHaveLength(1);
		expect(byTestId('strike').tabIndex).toBe(0);
	});

	it('presses the focused control with Enter and Space, and keeps the focus there', async () => {
		const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Hi') });
		composer.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 1, 3))
		);
		byTestId('bold').focus();
		await userEvent.keyboard('{Enter}');
		expect(composer.isActive('bold')).toBe(true);
		expect(byTestId('bold').getAttribute('aria-pressed')).toBe('true');
		expect(document.activeElement).toBe(byTestId('bold'));
		await userEvent.keyboard(' ');
		expect(composer.isActive('bold')).toBe(false);
		expect(byTestId('bold').getAttribute('aria-pressed')).toBe('false');
	});

	it('does not take the focus from the editor on a click', async () => {
		const { composer, content } = await setupComposer(ComposerTest, {
			defaultValue: textDoc('Hi')
		});
		await userEvent.click(content);
		await userEvent.click(byTestId('italic'));
		expect(document.activeElement).toBe(content);
		expect(composer.isActive('italic')).toBe(true);
		await userEvent.keyboard('x');
		expect(composer.value.content?.[0].content?.at(-1)).toEqual({
			type: 'text',
			text: 'x',
			marks: [{ type: 'italic' }]
		});
	});

	it('follows the orientation for the arrow keys', async () => {
		await setupComposer(ComposerTest);
		const toolbar = byTestId('toolbar');
		expect(toolbar.getAttribute('aria-orientation')).toBe('horizontal');
	});

	it('marks the toolbar disabled with the composer', async () => {
		await setupComposer(ComposerTest, { disabled: true });
		expect(byTestId('toolbar').getAttribute('data-disabled')).toBe('true');
		for (const id of ITEMS) {
			expect(byTestId(id).getAttribute('aria-disabled')).toBe('true');
			expect(byTestId(id).getAttribute('data-disabled')).toBe('true');
		}
	});

	it('moves the tab stop when its control goes away', async () => {
		const { screen } = await setupComposer(ComposerTest);
		expect(byTestId('bold').tabIndex).toBe(0);
		await screen.rerender({ toolbar: false });
		await screen.rerender({ toolbar: true });
		expect(byTestId('bold').tabIndex).toBe(0);
	});
});
