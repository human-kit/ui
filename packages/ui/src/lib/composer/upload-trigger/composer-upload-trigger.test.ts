import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { byTestId, imageFile, setupComposer } from '../../test-utils/composer.js';
import ComposerTest from '../root/composer-test.svelte';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Composer.UploadTrigger', () => {
	it('opens the file picker and uploads the picked files', async () => {
		const upload = vi.fn(() => new Promise<string>(() => {}));
		// The real click opens a dialog of the operating system; the spy keeps the input instead.
		const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
		const { composer } = await setupComposer(ComposerTest, { upload, accept: 'image/*,.pdf' });
		const trigger = byTestId('attach');
		expect(trigger.hasAttribute('data-disabled')).toBe(false);
		await userEvent.click(trigger);
		expect(click).toHaveBeenCalledTimes(1);
		const input = click.mock.contexts[0] as HTMLInputElement;
		expect(input.type).toBe('file');
		expect(input.multiple).toBe(true);
		expect(input.accept).toBe('image/*,.pdf');

		const data = new DataTransfer();
		data.items.add(imageFile());
		input.files = data.files;
		input.dispatchEvent(new Event('change'));
		expect(upload).toHaveBeenCalledTimes(0);
		await expect.poll(() => upload.mock.calls.length).toBe(1);
		expect(composer.attachments).toHaveLength(1);
	});

	it('is disabled without upload', async () => {
		const click = vi.spyOn(HTMLInputElement.prototype, 'click');
		const { composer } = await setupComposer(ComposerTest);
		const trigger = byTestId('attach');
		expect(trigger.getAttribute('data-disabled')).toBe('true');
		trigger.click();
		composer.openFilePicker();
		expect(click).not.toHaveBeenCalled();
	});
});
