import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
	byTestId,
	imageFile,
	pasteFiles,
	setupComposer,
	textDoc
} from '../../test-utils/composer.js';
import ComposerTest from '../root/composer-test.svelte';
import type { ComposerAttachment, ComposerUploadOptions } from '../root/context.svelte.js';

type Pending = {
	file: File;
	options: ComposerUploadOptions;
	resolve: (url: string) => void;
	reject: (error: unknown) => void;
};

function fakeUpload() {
	const pending: Pending[] = [];
	const upload = vi.fn(
		(file: File, options: ComposerUploadOptions) =>
			new Promise<string>((resolve, reject) => {
				pending.push({ file, options, resolve, reject });
			})
	);
	return { upload, pending };
}

function attachmentRows() {
	return [...document.querySelectorAll<HTMLElement>('[data-testid="attachment"]')];
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Composer.Attachments', () => {
	it('uploads a pasted image with progress, and keeps it as an attachment', async () => {
		const { upload, pending } = fakeUpload();
		const changes: ComposerAttachment[][] = [];
		const { composer, content } = await setupComposer(ComposerTest, {
			upload,
			onAttachmentsChange: (list: ComposerAttachment[]) => changes.push(list)
		});
		const revoke = vi.spyOn(URL, 'revokeObjectURL');
		await userEvent.click(content);
		pasteFiles(content, [imageFile()]);
		await expect.poll(() => pending.length).toBe(1);
		expect(pending[0].file.name).toBe('photo.png');

		const container = byTestId('attachments');
		expect(container.getAttribute('data-uploading')).toBe('true');
		expect(byTestId('root').getAttribute('data-uploading')).toBe('true');
		const [attachment] = composer.attachments;
		expect(attachment.status).toBe('uploading');
		expect(attachment.previewUrl?.startsWith('blob:')).toBe(true);

		pending[0].options.onProgress(0.5);
		await expect.poll(() => attachmentRows()[0]?.getAttribute('data-progress')).toBe('0.5');
		pending[0].options.onProgress(7);
		await expect.poll(() => composer.attachments[0].progress).toBe(1);

		pending[0].resolve('https://cdn.example.com/photo.png');
		await expect.poll(() => attachmentRows()[0]?.getAttribute('data-status')).toBe('done');
		expect(composer.attachments[0].url).toBe('https://cdn.example.com/photo.png');
		expect(composer.attachments[0].previewUrl).toBe('https://cdn.example.com/photo.png');
		expect(revoke).toHaveBeenCalledWith(attachment.previewUrl);
		expect(composer.uploading).toBe(false);
		expect(container.hasAttribute('data-uploading')).toBe(false);
		// The text holds no image in this mode.
		expect(composer.state.doc.textContent).toBe('');
		expect(changes.length).toBeGreaterThanOrEqual(3);
	});

	it('gives the focus to the editor when the button that the user pressed goes away', async () => {
		const { upload, pending } = fakeUpload();
		const { composer, content } = await setupComposer(ComposerTest, { upload });
		composer.uploadFiles([imageFile('a.png'), imageFile('b.png')]);
		await expect.poll(() => pending.length).toBe(2);
		const remove = () => document.querySelector<HTMLElement>('[data-testid="remove"]')!;
		await userEvent.tab();
		remove().focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => attachmentRows().length).toBe(1);
		await expect.poll(() => document.activeElement).toBe(content);
		// A press of the pointer does not open the keyboard of a phone.
		await userEvent.click(remove());
		await expect.poll(() => attachmentRows().length).toBe(0);
		expect(document.activeElement).not.toBe(content);
	});

	it('shows an error, and uploads again on retry', async () => {
		const { upload, pending } = fakeUpload();
		const { composer } = await setupComposer(ComposerTest, { upload });
		composer.uploadFiles([imageFile()]);
		await expect.poll(() => pending.length).toBe(1);
		const failure = new Error('Network');
		pending[0].reject(failure);
		await expect.poll(() => composer.attachments[0]?.status).toBe('error');
		expect(composer.attachments[0].error).toBe(failure);

		await userEvent.click(byTestId('retry'));
		await expect.poll(() => pending.length).toBe(2);
		expect(composer.attachments[0].status).toBe('uploading');
		expect(composer.attachments[0].error).toBeNull();
		pending[1].resolve('https://cdn.example.com/a.png');
		await expect.poll(() => composer.attachments[0]?.status).toBe('done');
		// A retry of an attachment that has no error does nothing.
		composer.retryAttachment(composer.attachments[0].id);
		expect(pending).toHaveLength(2);
	});

	it('aborts the upload and revokes the preview on remove', async () => {
		const { upload, pending } = fakeUpload();
		const { composer } = await setupComposer(ComposerTest, { upload });
		const revoke = vi.spyOn(URL, 'revokeObjectURL');
		composer.uploadFiles([imageFile()]);
		await expect.poll(() => pending.length).toBe(1);
		const preview = composer.attachments[0].previewUrl;
		await userEvent.click(byTestId('remove'));
		expect(composer.attachments).toEqual([]);
		expect(pending[0].options.signal.aborted).toBe(true);
		expect(revoke).toHaveBeenCalledWith(preview);
		expect(byTestId('attachments').getAttribute('data-empty')).toBe('true');
		// A late answer of the aborted upload changes nothing.
		pending[0].resolve('https://cdn.example.com/late.png');
		pending[0].options.onProgress(0.9);
		await new Promise((resolve) => setTimeout(resolve, 10));
		expect(composer.attachments).toEqual([]);
		composer.removeAttachment('missing');
	});

	it('leaves out files that do not match accept, and takes none without upload', async () => {
		const { upload, pending } = fakeUpload();
		const { composer } = await setupComposer(ComposerTest, { upload, accept: 'image/png,.pdf' });
		const text = new File(['x'], 'notes.txt', { type: 'text/plain' });
		const pdf = new File(['x'], 'doc.pdf', { type: '' });
		const added = composer.uploadFiles([
			text,
			pdf,
			imageFile(),
			new File(['x'], 'a.gif', { type: 'image/gif' })
		]);
		expect(added.map((attachment) => attachment.name)).toEqual(['doc.pdf', 'photo.png']);
		expect(added[0].previewUrl).toBeNull();
		await expect.poll(() => pending.length).toBe(2);
		expect(composer.uploadFiles([text])).toEqual([]);
	});

	it('does nothing with files when there is no upload', async () => {
		const { composer, content } = await setupComposer(ComposerTest);
		expect(composer.uploadFiles([imageFile()])).toEqual([]);
		expect(composer.canUpload).toBe(false);
		pasteFiles(content, [imageFile()]);
		expect(composer.attachments).toEqual([]);
	});

	it('puts an inline image where it was pasted when the upload ends', async () => {
		const { upload, pending } = fakeUpload();
		const { composer, content } = await setupComposer(ComposerTest, {
			upload,
			attachmentMode: 'inline',
			defaultValue: textDoc('ab')
		});
		const revoke = vi.spyOn(URL, 'revokeObjectURL');
		await userEvent.click(content);
		composer.dispatch(
			composer.state.tr.setSelection(
				(await import('../../internal/editor/state/index.js')).TextSelection.create(
					composer.state.doc,
					2
				)
			)
		);
		pasteFiles(content, [imageFile()]);
		await expect.poll(() => pending.length).toBe(1);
		const placeholder = content.querySelector('[data-composer-upload-placeholder]');
		expect(placeholder).not.toBeNull();
		expect(placeholder?.querySelector('img')?.getAttribute('src')?.startsWith('blob:')).toBe(true);
		const preview = composer.attachments[0].previewUrl;

		// Text typed before the place moves the image with it.
		composer.insertText('X', 1, 1);
		pending[0].resolve('https://cdn.example.com/inline.png');
		await expect.poll(() => composer.attachments.length).toBe(0);
		expect(content.querySelector('[data-composer-upload-placeholder]')).toBeNull();
		const paragraph = composer.value.content?.[0].content ?? [];
		expect(paragraph.map((node) => node.type)).toEqual(['text', 'image', 'text']);
		expect(paragraph[0].text).toBe('Xa');
		expect(paragraph[1].attrs?.src).toBe('https://cdn.example.com/inline.png');
		expect(revoke).toHaveBeenCalledWith(preview);
	});

	it('drops the inline placeholder when the upload fails', async () => {
		const { upload, pending } = fakeUpload();
		const { composer, content } = await setupComposer(ComposerTest, {
			upload,
			attachmentMode: 'inline'
		});
		composer.uploadFiles([imageFile()]);
		await expect.poll(() => pending.length).toBe(1);
		expect(content.querySelector('[data-composer-upload-placeholder]')).not.toBeNull();
		pending[0].reject(new Error('No'));
		await expect.poll(() => composer.attachments[0]?.status).toBe('error');
		expect(content.querySelector('[data-composer-upload-placeholder]')).toBeNull();
		composer.retryAttachment(composer.attachments[0].id);
		await expect
			.poll(() => content.querySelector('[data-composer-upload-placeholder]'))
			.not.toBeNull();
		composer.removeAttachment(composer.attachments[0].id);
		expect(content.querySelector('[data-composer-upload-placeholder]')).toBeNull();
	});

	it('keeps an image as an attachment when its URL cannot go into the text', async () => {
		const { upload, pending } = fakeUpload();
		const { composer } = await setupComposer(ComposerTest, { upload, attachmentMode: 'inline' });
		composer.uploadFiles([imageFile()]);
		await expect.poll(() => pending.length).toBe(1);
		pending[0].resolve('javascript:alert(1)');
		await expect.poll(() => composer.attachments[0]?.status).toBe('done');
		expect(composer.attachments[0].inline).toBe(false);
	});

	it('uploads dropped files at the drop point', async () => {
		const { upload, pending } = fakeUpload();
		const { content } = await setupComposer(ComposerTest, { upload });
		const data = new DataTransfer();
		data.items.add(imageFile('dropped.png'));
		const rect = content.getBoundingClientRect();
		const drop = new DragEvent('drop', {
			dataTransfer: data,
			clientX: rect.left + 2,
			clientY: rect.top + 2,
			bubbles: true,
			cancelable: true
		});
		content.dispatchEvent(drop);
		await expect.poll(() => pending.length).toBe(1);
		expect(pending[0].file.name).toBe('dropped.png');
		expect(drop.defaultPrevented).toBe(true);
	});

	it('clears the attachments with clear(), and reports them on submit', async () => {
		const { upload, pending } = fakeUpload();
		const onSubmit = vi.fn();
		const { composer } = await setupComposer(ComposerTest, { upload, onSubmit });
		const revoke = vi.spyOn(URL, 'revokeObjectURL');
		composer.uploadFiles([imageFile()]);
		await expect.poll(() => pending.length).toBe(1);
		// The upload runs: a send would lose the file.
		expect(composer.submit()).toBe(false);
		expect(onSubmit).not.toHaveBeenCalled();
		const preview = composer.attachments[0].previewUrl;
		composer.clear();
		expect(composer.attachments).toEqual([]);
		expect(pending[0].options.signal.aborted).toBe(true);
		expect(revoke).toHaveBeenCalledWith(preview);
	});

	it('stops the uploads and revokes the previews on destroy', async () => {
		const { upload, pending } = fakeUpload();
		const { screen, composer } = await setupComposer(ComposerTest, { upload });
		const revoke = vi.spyOn(URL, 'revokeObjectURL');
		composer.uploadFiles([imageFile('a.png'), imageFile('b.png')]);
		await expect.poll(() => pending.length).toBe(2);
		const previews = composer.attachments.map((attachment) => attachment.previewUrl);
		screen.unmount();
		expect(pending.every((item) => item.options.signal.aborted)).toBe(true);
		for (const preview of previews) expect(revoke).toHaveBeenCalledWith(preview);
	});
});
