import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
	byTestId,
	clipboardEvent,
	imageFile,
	pasteFiles,
	setupComposer,
	textDoc
} from '../../test-utils/composer.js';
import ComposerRejectTest from './composer-reject-test.svelte';
import ComposerTest from './composer-test.svelte';

const pdf = (name = 'report.pdf') => new File(['%PDF'], name, { type: 'application/pdf' });
const rejection = (file: File) => ({
	file,
	reason: 'type',
	message: `${file.name} is not a permitted type of file`
});
const announced = () => document.querySelector('[data-live-announcer]')?.textContent ?? '';

/** The ways in which a user gives files to the composer. */
const actions = {
	paste: async (content: HTMLElement, files: File[]) => pasteFiles(content, files),
	drop: async (content: HTMLElement, files: File[]) => {
		const data = new DataTransfer();
		for (const file of files) data.items.add(file);
		const rect = content.getBoundingClientRect();
		const at = { clientX: rect.left + 2, clientY: rect.top + 2 };
		content.dispatchEvent(
			new DragEvent('drop', { dataTransfer: data, ...at, bubbles: true, cancelable: true })
		);
	},
	'file picker': async (_content: HTMLElement, files: File[]) => {
		// The real click opens a dialog of the operating system; the spy keeps the input instead.
		const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
		await userEvent.click(byTestId('attach'));
		const input = click.mock.contexts[0] as HTMLInputElement;
		const data = new DataTransfer();
		for (const file of files) data.items.add(file);
		input.files = data.files;
		input.dispatchEvent(new Event('change'));
	}
};

async function setup(props: Record<string, unknown> = {}) {
	const upload = vi.fn(() => new Promise<string>(() => {}));
	const result = await setupComposer(ComposerTest, {
		upload,
		defaultValue: textDoc('hi'),
		...props
	});
	await userEvent.click(result.content);
	return { ...result, upload };
}

/** A paste that the editor cannot read is tried again a moment later. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

beforeEach(() => {
	for (const node of document.querySelectorAll('[data-live-announcer]')) node.textContent = '';
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe.each(Object.entries(actions))('Composer: a file that it does not take, %s', (_, give) => {
	it('tells it once, and uploads the other files', async () => {
		const onReject = vi.fn();
		const { content, upload } = await setup({ onReject });
		const files = [pdf(), imageFile(), pdf('notes.pdf')];
		await give(content, files);
		await settle();
		expect(onReject.mock.calls).toEqual([[[rejection(files[0]), rejection(files[2])]]]);
		expect(upload).toHaveBeenCalledTimes(1);
		await expect
			.poll(announced)
			.toBe(`${rejection(files[0]).message}. ${rejection(files[2]).message}`);
	});

	it('tells it once when it takes no file, and changes nothing', async () => {
		const onReject = vi.fn();
		const { composer, content, upload } = await setup({ onReject });
		const file = pdf();
		await give(content, [file]);
		await settle();
		expect(onReject.mock.calls).toEqual([[[rejection(file)]]]);
		expect(upload).not.toHaveBeenCalled();
		expect(composer.text).toBe('hi');
		expect(composer.attachments).toEqual([]);
	});

	it('takes each file with an accept of */*, as the picker of the browser does', async () => {
		const onReject = vi.fn();
		const { composer, content, upload } = await setup({ onReject, accept: '*/*' });
		const files = [pdf(), new File(['x'], 'no-type')];
		await give(content, files);
		await expect
			.poll(() => composer.attachments.map(({ name }) => name))
			.toEqual(['report.pdf', 'no-type']);
		expect(upload).toHaveBeenCalledTimes(2);
		expect(onReject).not.toHaveBeenCalled();
	});

	it('announces it with no callback', async () => {
		const { content } = await setup();
		await give(content, [pdf()]);
		await expect.poll(announced).toBe('report.pdf is not a permitted type of file');
	});
});

describe('Composer: an image that goes in with the HTML of the paste', () => {
	// A copy of an image of a page: the file, and HTML that names it.
	it('is not refused', async () => {
		const onReject = vi.fn();
		const { content } = await setup({ onReject, accept: 'application/pdf' });
		const data = new DataTransfer();
		data.items.add(imageFile());
		data.items.add(new File(['x'], 'notes.txt', { type: 'text/plain' }));
		data.setData('text/html', '<img src="https://example.com/a.png">');
		content.dispatchEvent(clipboardEvent('paste', data));
		await settle();
		expect(content.querySelector('img[src="https://example.com/a.png"]')).toBeTruthy();
		// The file that did not go in is still told.
		const refused: { file: File }[] = onReject.mock.calls.flat(2);
		expect(refused.map((rejection) => rejection.file.name)).toEqual(['notes.txt']);
	});
});

describe('Composer: the announcement of files that it does not take', () => {
	it('gives the names of three files at most', async () => {
		const { composer } = await setup();
		composer.uploadFiles(['a', 'b', 'c', 'd', 'e'].map((name) => pdf(`${name}.pdf`)));
		await expect.poll(announced).toContain('c.pdf');
		expect(announced()).toContain('and 2 more');
		expect(announced()).not.toContain('d.pdf');
	});

	it('uses the language of the page', async () => {
		const onReject = vi.fn();
		const { composer } = await setupComposer(ComposerRejectTest, {
			locale: 'es-AR',
			upload: () => new Promise<string>(() => {}),
			onReject
		});
		composer.uploadFiles([pdf()]);
		const message = 'report.pdf no es un tipo de archivo permitido';
		expect(onReject.mock.calls[0][0][0].message).toBe(message);
		await expect.poll(announced).toBe(message);
	});
});
