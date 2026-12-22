import { TextSelection } from '../../internal/editor/state/index.js';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { byTestId, setupComposer, textDoc } from '../../test-utils/composer.js';
import ComposerTest from '../root/composer-test.svelte';

describe('Composer.Toggle', () => {
	it('shows the state of its mark with aria-pressed and data-active', async () => {
		const { composer, content } = await setupComposer(ComposerTest, {
			defaultValue: textDoc('Hi')
		});
		const bold = byTestId('bold');
		expect(bold.getAttribute('type')).toBe('button');
		expect(bold.getAttribute('aria-pressed')).toBe('false');
		expect(bold.hasAttribute('data-active')).toBe(false);
		await userEvent.click(content);
		composer.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 1, 3))
		);
		await userEvent.click(bold);
		expect(bold.getAttribute('aria-pressed')).toBe('true');
		expect(bold.getAttribute('data-active')).toBe('true');
		await expect
			.poll(() => document.querySelector('[data-live-announcer]')?.textContent)
			.toBe('Bold on');
	});

	it('toggles a block type', async () => {
		const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Hi') });
		const quote = byTestId('blockquote');
		await userEvent.click(quote);
		expect(composer.state.doc.firstChild?.type.name).toBe('blockquote');
		expect(quote.getAttribute('aria-pressed')).toBe('true');
		await userEvent.click(byTestId('orderedList'));
		expect(byTestId('orderedList').getAttribute('aria-pressed')).toBe('true');
	});

	it('is disabled where its mark does not apply', async () => {
		const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Hi') });
		composer.run('codeBlock');
		const bold = byTestId('bold');
		await expect.poll(() => bold.getAttribute('data-disabled')).toBe('true');
		expect(bold.getAttribute('aria-disabled')).toBe('true');
		bold.click();
		expect(composer.isActive('bold')).toBe(false);
		expect(byTestId('codeBlock').getAttribute('aria-pressed')).toBe('true');
	});
});
