import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { byTestId, setupComposer, textDoc } from '../../test-utils/composer.js';
import ComposerTest from '../root/composer-test.svelte';
import ButtonTest from './composer-button-test.svelte';

describe('Composer.Button', () => {
	it('runs its command, with aria-pressed for a format command', async () => {
		const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Hi') });
		const list = byTestId('bulletList');
		expect(list.getAttribute('aria-pressed')).toBe('false');
		await userEvent.click(list);
		expect(composer.state.doc.firstChild?.type.name).toBe('bulletList');
		expect(list.getAttribute('aria-pressed')).toBe('true');
		expect(list.getAttribute('data-active')).toBe('true');
	});

	it('has no aria-pressed for an action, and follows whether it can run', async () => {
		const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Hi') });
		const undo = byTestId('undo');
		expect(undo.hasAttribute('aria-pressed')).toBe(false);
		expect(undo.getAttribute('data-disabled')).toBe('true');
		composer.insertText('!');
		await expect.poll(() => undo.hasAttribute('data-disabled')).toBe(false);
		await userEvent.click(undo);
		expect(composer.text).toBe('Hi');
		expect(byTestId('redo').hasAttribute('data-disabled')).toBe(false);
	});

	it('runs a custom press with the composer', async () => {
		const onPress = vi.fn();
		const onclick = vi.fn();
		await setupComposer(ButtonTest, { onPress, onclick });
		await userEvent.click(byTestId('custom'));
		expect(onclick).toHaveBeenCalledTimes(1);
		expect(onPress).toHaveBeenCalledTimes(1);
		expect(onPress.mock.calls[0][0].text).toBe('Hi');
		expect(byTestId('custom').tabIndex).toBe(0);
	});

	it('keeps the focus in the editor when it is pressed, so that a send button keeps the keyboard up', async () => {
		const onPress = vi.fn();
		await setupComposer(ButtonTest, { onPress });
		const content = byTestId('content');
		content.focus();
		expect(document.activeElement).toBe(content);

		await userEvent.click(byTestId('custom'));

		expect(onPress).toHaveBeenCalledTimes(1);
		expect(document.activeElement).toBe(content);
	});

	it('does nothing when disabled', async () => {
		const onPress = vi.fn();
		await setupComposer(ButtonTest, { onPress, disabled: true });
		// The browser automation refuses to click an `aria-disabled` control; a script click is a
		// press all the same.
		byTestId('custom').click();
		expect(onPress).not.toHaveBeenCalled();
		expect(byTestId('custom').getAttribute('aria-disabled')).toBe('true');
	});

	it('lets a click handler prevent the press', async () => {
		const onPress = vi.fn();
		await setupComposer(ButtonTest, {
			onPress,
			onclick: (event: MouseEvent) => event.preventDefault()
		});
		await userEvent.click(byTestId('custom'));
		expect(onPress).not.toHaveBeenCalled();
	});
});
