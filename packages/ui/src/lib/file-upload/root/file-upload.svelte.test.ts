import { flushSync, hydrate, mount, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, page, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import type { FileUploadContext, UploadFile, UploadOptions } from '../types.js';
import FileUploadSpreadTest from './file-upload-spread-test.svelte';
import FileUploadTest from './file-upload-test.svelte';

const file = (name: string, options: { type?: string; size?: number } = {}) =>
	new File([new Uint8Array(options.size ?? 4)], name, { type: options.type ?? 'text/plain' });
const rows = () => Array.from(document.querySelectorAll<HTMLElement>('[data-file-upload-item]'));
const names = () => rows().map((row) => row.querySelector('b')?.textContent);
const statuses = () => rows().map((row) => row.dataset.status);
const button = (name: string) => page.getByRole('button', { name, exact: true });
const spoken = () =>
	Array.from(document.querySelectorAll('[data-live-announcer]'), (node) => node.textContent).join();
const form = () => new FormData(document.querySelector('form')!);

/** Picks files as the picker of the browser does. */
async function pick(...files: File[]) {
	const input = document.querySelector<HTMLInputElement>(
		'[data-file-upload-trigger] + input[type="file"]'
	)!;
	const transfer = new DataTransfer();
	for (const one of files) transfer.items.add(one);
	input.files = transfer.files;
	input.dispatchEvent(new Event('change', { bubbles: true }));
	await tick();
}

/** An `upload` whose answers the test gives. */
function server() {
	const calls: (UploadOptions & {
		name: string;
		answer: (result?: unknown) => Promise<void>;
		fail: () => Promise<void>;
	})[] = [];
	const settle = () => new Promise<void>((resolve) => setTimeout(resolve));
	const upload = vi.fn(
		(sent: File, options: UploadOptions) =>
			new Promise<unknown>((resolve, reject) =>
				calls.push({
					name: sent.name,
					signal: options.signal,
					onProgress: options.onProgress,
					answer: (result) => (resolve(result), settle()),
					fail: () => (reject(new Error('offline')), settle())
				})
			)
	);
	return { calls, upload };
}

afterEach(() => vi.restoreAllMocks());

describe('FileUpload', () => {
	it('lists the files that the user picks, and takes the same file two times', async () => {
		await render(FileUploadTest);
		expect(document.querySelector('[data-file-upload-root]')?.hasAttribute('data-empty')).toBe(
			true
		);
		await pick(file('a.txt', { size: 1200 }), file('b.txt'));
		expect(names()).toEqual(['a.txt', 'b.txt']);
		expect(statuses()).toEqual(['ready', 'ready']);
		expect(rows()[0].querySelector('[data-file-upload-item-status]')?.textContent).toBe('1.2 kB');
		expect(await axeViolations(document.body)).toBe('');
		await pick(file('a.txt'));
		expect(names()).toHaveLength(3);
	});

	it('uploads, tells the progress and keeps the answer', async () => {
		const { calls, upload } = server();
		const onUploadEnd = vi.fn();
		await render(FileUploadTest, { upload, name: 'doc', onUploadEnd });
		await pick(file('a.txt'));
		await tick();
		const bar = page.getByRole('progressbar', { name: /a\.txt/ });
		expect(bar.element().hasAttribute('aria-valuenow')).toBe(false);
		expect(rows()[0].hasAttribute('data-indeterminate')).toBe(true);
		expect(await axeViolations(document.body)).toBe('');
		calls[0].onProgress(0.4);
		await tick();
		expect(bar.element().getAttribute('aria-valuenow')).toBe('40');
		expect(rows()[0].style.getPropertyValue('--file-progress')).toBe('0.4');
		expect(rows()[0].textContent).toContain('40%');
		expect(form().getAll('doc')).toEqual([]);
		await calls[0].answer({ url: '/files/a.txt', key: 7 });
		expect(statuses()).toEqual(['done']);
		expect(form().getAll('doc')).toEqual(['/files/a.txt']);
		expect(onUploadEnd.mock.calls[0][0]).toMatchObject({
			status: 'done',
			url: '/files/a.txt',
			result: { key: 7 }
		});
		expect(document.querySelector('[role="progressbar"]')).toBeNull();
	});

	it('uploads some files at the same time, and the others wait', async () => {
		const { calls, upload } = server();
		await render(FileUploadTest, { upload, concurrency: 2 });
		await pick(file('a'), file('b'), file('c'));
		expect(statuses()).toEqual(['uploading', 'uploading', 'queued']);
		await calls[1].answer();
		expect(statuses()).toEqual(['uploading', 'done', 'uploading']);
	});

	it('waits for start with autoUpload={false}', async () => {
		const { upload } = server();
		let context: FileUploadContext | undefined;
		await render(FileUploadTest, {
			upload,
			autoUpload: false,
			get current() {
				return context;
			},
			set current(next) {
				context = next;
			}
		});
		await pick(file('a'));
		expect(statuses()).toEqual(['ready']);
		expect(upload).not.toHaveBeenCalled();
		context!.start();
		await tick();
		expect(statuses()).toEqual(['uploading']);
	});

	it('shows an error, and sends the file again with the focus in its row', async () => {
		const { calls, upload } = server();
		await render(FileUploadTest, { upload });
		await pick(file('a.txt'));
		await calls[0].fail();
		expect(statuses()).toEqual(['error']);
		await vi.waitFor(() => expect(spoken()).toContain('a.txt'));
		expect(await axeViolations(document.body)).toBe('');
		await userEvent.click(button('Retry a.txt'));
		await vi.waitFor(() => expect(calls).toHaveLength(2));
		await vi.waitFor(() => expect(rows()[0].contains(document.activeElement)).toBe(true));
		await calls[1].answer('/a.txt');
		expect(statuses()).toEqual(['done']);
	});

	it('stops an upload, drops its late answer, and starts the next one', async () => {
		const { calls, upload } = server();
		await render(FileUploadTest, { upload, concurrency: 1 });
		await pick(file('a.txt'), file('b.txt'));
		await userEvent.click(button('Cancel a.txt'));
		expect(calls[0].signal.aborted).toBe(true);
		await vi.waitFor(() => expect(statuses()).toEqual(['canceled', 'uploading']));
		calls[0].onProgress(0.9);
		await calls[0].answer('/a.txt');
		expect(statuses()).toEqual(['canceled', 'uploading']);
		await vi.waitFor(() => expect(rows()[0].contains(document.activeElement)).toBe(true));
	});

	it('stops the uploads when it goes away', async () => {
		const { calls, upload } = server();
		const view = await render(FileUploadTest, { upload });
		await pick(file('a.txt'));
		await view.unmount();
		expect(calls[0].signal.aborted).toBe(true);
	});

	describe('limits', () => {
		it('gives a reason for each file that it does not take, and announces them', async () => {
			const onReject = vi.fn();
			await render(FileUploadTest, {
				accept: '.txt,image/*',
				maxSize: 1000,
				maxFiles: 2,
				validate: (one: File) => (one.name.startsWith('~') ? `${one.name} is temporary` : null),
				onReject
			});
			await pick(
				file('a.txt'),
				file('b.exe', { type: '' }),
				file('c.txt', { size: 5000 }),
				file('~d.txt'),
				file('e.png', { type: 'image/png' }),
				file('f.txt')
			);
			expect(names()).toEqual(['a.txt', 'e.png']);
			expect(onReject.mock.calls[0][0].map(({ reason }: { reason: string }) => reason)).toEqual([
				'type',
				'size',
				'custom',
				'count'
			]);
			const shown = Array.from(
				document.querySelectorAll('[data-file-upload-rejections] li'),
				(row) => row.textContent!
			);
			expect(shown[0]).toContain('b.exe');
			expect(shown[1]).toContain('1 kB');
			expect(shown[2]).toBe('~d.txt is temporary');
			expect(shown[3]).toContain('2');
			await vi.waitFor(() => expect(spoken()).toContain(shown[0]));
			expect(spoken()).toContain('a.txt');
			// The next good pick takes the old reasons away.
			await userEvent.click(button('Remove a.txt'));
			await pick(file('g.txt'));
			expect(document.querySelector('[data-file-upload-rejections]')).toBeNull();
		});

		it('replaces the file when there can be only one', async () => {
			const { calls, upload } = server();
			await render(FileUploadTest, { maxFiles: 1, upload });
			await pick(file('a.txt'));
			await pick(file('b.txt'));
			expect(names()).toEqual(['b.txt']);
			expect(calls[0].signal.aborted).toBe(true);
			expect(
				document.querySelector<HTMLInputElement>('[data-file-upload-trigger] + input')?.multiple
			).toBe(false);
		});

		it('is in the language of the page', async () => {
			await render(FileUploadTest, { locale: 'es', accept: 'image/*' });
			await pick(file('a.txt'));
			expect(document.querySelector('[data-reason="type"]')?.textContent).toMatch(/a\.txt.*tipo/);
		});
	});

	it('moves the focus to the next file, the one before, and then the picker', async () => {
		const onRemove = vi.fn();
		await render(FileUploadTest, { onRemove });
		await pick(file('a'), file('b'), file('c'));
		await userEvent.click(button('Remove b'));
		await vi.waitFor(() => expect(document.activeElement).toBe(button('Remove c').element()));
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(document.activeElement).toBe(button('Remove a').element()));
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() =>
			expect(document.activeElement).toBe(button('Drop files here').element())
		);
		expect(onRemove.mock.calls.map(([one]) => one.name)).toEqual(['b', 'c', 'a']);
	});

	it('moves the focus in the document of the component', async () => {
		const frame = document.body.appendChild(document.createElement('iframe'));
		const page = frame.contentDocument!;
		const files = ['1', '2'].map((id) => ({ id, name: `${id}.txt`, url: `/${id}` }));
		const app = mount(FileUploadTest, { target: page.body, props: { defaultFiles: files } });
		flushSync();
		const remove = (name: string) =>
			page.querySelector<HTMLButtonElement>(`[aria-label="Remove ${name}"]`)!;

		remove('1.txt').focus();
		remove('1.txt').click();
		await expect.poll(() => page.activeElement?.getAttribute('aria-label')).toBe('Remove 2.txt');
		await unmount(app);
		frame.remove();
	});

	it('gives the memory of each preview back', async () => {
		const made = vi.spyOn(URL, 'createObjectURL');
		const back = vi.spyOn(URL, 'revokeObjectURL');
		const pixel = await (
			await fetch('data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7')
		).blob();
		const view = await render(FileUploadTest, { previews: true });
		await pick(new File([pixel], 'a.gif', { type: 'image/gif' }), file('b.txt'));
		await tick();
		expect(rows()[0].querySelector('img')?.src).toBe(made.mock.results[0].value);
		expect(rows()[1].textContent).toContain('no picture');
		expect(made).toHaveBeenCalledTimes(1);
		await userEvent.click(button('Remove a.gif'));
		expect(back).toHaveBeenCalledWith(made.mock.results[0].value);
		await pick(new File([pixel], 'c.gif', { type: 'image/gif' }));
		await tick();
		await view.unmount();
		expect(back).toHaveBeenCalledTimes(2);
	});

	it('shows other content for an image that the browser cannot draw', async () => {
		await render(FileUploadTest, { previews: true });
		await pick(file('a.heic', { type: 'image/heic' }));
		await vi.waitFor(() => expect(rows()[0].textContent).toContain('no picture'));
	});

	it('starts with the files of the server, and shows the ones that the form still has', async () => {
		const { upload } = server();
		const files: UploadFile[] = [
			{ id: 'x1', name: 'old.pdf', size: 2_500_000, url: '/files/old.pdf' },
			{ id: 'x2', name: 'photo.png', type: 'image/png', url: '/photo.png' }
		];
		const onFilesChange = vi.fn();
		await render(FileUploadTest, {
			defaultFiles: files,
			upload,
			name: 'doc',
			getValue: (one: UploadFile) => one.id,
			onFilesChange,
			previews: true
		});
		expect(statuses()).toEqual(['done', 'done']);
		expect(rows()[1].querySelector('img')?.getAttribute('src')).toBe('/photo.png');
		expect(form().getAll('doc')).toEqual(['x1', 'x2']);
		expect(upload).not.toHaveBeenCalled();
		await userEvent.click(button('Remove old.pdf'));
		expect(form().getAll('doc')).toEqual(['x2']);
		expect(onFilesChange).toHaveBeenCalledTimes(1);
	});

	it('sends the files with the form when there is no upload, and follows a reset', async () => {
		await render(FileUploadTest, { name: 'doc' });
		await pick(file('a.txt'), file('b.txt'));
		expect(form().getAll('doc')).toMatchObject([{ name: 'a.txt' }, { name: 'b.txt' }]);
		await userEvent.click(button('Reset'));
		await expect.poll(rows).toHaveLength(0);
		expect(form().getAll('doc')).toEqual([]);
	});

	it.each([
		['no files', undefined, []],
		['files with no binding', [{ id: '1', name: 'old.pdf', url: '/old.pdf' }], ['old.pdf']]
	])('keeps the files when a spread changes, from %s', async (_name, files, first) => {
		const { rerender } = await render(FileUploadSpreadTest, { files, 'data-n': 1 });
		await pick(file('a.txt'));
		expect(names()).toEqual([...first, 'a.txt']);
		await rerender({ 'data-n': 2 });
		expect(names()).toEqual([...first, 'a.txt']);
		await rerender({ files: [{ id: '2', name: 'new.pdf', url: '/new.pdf' }] });
		expect(names()).toEqual(['new.pdf']);
	});

	it('goes back to the first files on a reset, and tells them', async () => {
		const defaultFiles = [{ id: '1', name: 'old.pdf', url: '/old.pdf' }];
		const onFilesChange = vi.fn();
		await render(FileUploadTest, { name: 'doc', defaultFiles, onFilesChange });
		await pick(file('a.txt'));
		onFilesChange.mockClear();
		await userEvent.click(button('Reset'));
		await expect.poll(names).toEqual(['old.pdf']);
		expect(form().getAll('doc')).toEqual(['/old.pdf']);
		expect(onFilesChange.mock.calls).toEqual([[defaultFiles]]);
	});

	it('keeps the files when a handler stops the reset', async () => {
		await render(FileUploadTest, {
			name: 'doc',
			onreset: (event: Event) => event.preventDefault()
		});
		await pick(file('a.txt'));
		await userEvent.click(button('Reset'));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(names()).toEqual(['a.txt']);
		expect(form().getAll('doc')).toMatchObject([{ name: 'a.txt' }]);
	});

	describe('paste', () => {
		const paste = (target: Element, files: File[], text?: string) => {
			const data = new DataTransfer();
			for (const one of files) data.items.add(one);
			if (text) data.setData('text/plain', text);
			const event = new ClipboardEvent('paste', {
				clipboardData: data,
				bubbles: true,
				cancelable: true
			});
			target.dispatchEvent(event);
			flushSync();
			return event;
		};

		it('takes the files in the component, and with pasteAnywhere on all of the page', async () => {
			const view = await render(FileUploadTest);
			// Firefox makes an empty clipboard for a synthetic event.
			const probe = new DataTransfer();
			probe.items.add(file('a'));
			const event = new ClipboardEvent('paste', { clipboardData: probe });
			if (!event.clipboardData?.files.length) return;
			paste(button('Drop files here').element(), [file('one')]);
			expect(names()).toEqual(['one']);
			paste(button('Choose files').element(), [file('two')]);
			expect(names()).toEqual(['one', 'two']);
			paste(document.body, [file('no')]);
			expect(names()).toHaveLength(2);
			await view.rerender({ pasteAnywhere: true });
			paste(document.body, [file('three')]);
			expect(names()).toHaveLength(3);
			// A text field wants the text of a copy that has the two.
			const field = page.getByLabelText('Title').element();
			expect(paste(field, [file('picture')], 'text').defaultPrevented).toBe(false);
			expect(names()).toHaveLength(3);
		});
	});

	it('takes the files in a folder that the user drops, with their paths', async () => {
		await render(FileUploadTest, { accept: '.txt' });
		const entry = (one: File, fullPath: string) => ({
			isFile: true,
			isDirectory: false,
			name: one.name,
			fullPath,
			file: (done: (file: File) => void) => done(one)
		});
		const folder = (name: string, children: unknown[]) => ({
			isFile: false,
			isDirectory: true,
			name,
			createReader: () => {
				// The browser gives the entries in parts.
				const rest = [...children];
				return { readEntries: (done: (part: unknown[]) => void) => done(rest.splice(0, 1)) };
			}
		});
		const root = folder('docs', [
			entry(file('b.txt'), '/docs/b.txt'),
			folder('more', [entry(file('c.txt'), '/docs/more/c.txt')]),
			entry(file('a.txt'), '/docs/a.txt'),
			entry(file('.DS_Store'), '/docs/.DS_Store')
		]);
		const items = [root, entry(file('z.txt'), '/z.txt')].map((one) => ({
			kind: 'file',
			webkitGetAsEntry: () => one,
			getAsFile: () => file('z.txt')
		}));
		const event = new DragEvent('drop', { bubbles: true, cancelable: true });
		Object.defineProperty(event, 'dataTransfer', { value: { items, types: ['Files'], files: [] } });
		button('Drop files here').element().dispatchEvent(event);
		await vi.waitFor(() => expect(names()).toEqual(['a.txt', 'b.txt', 'c.txt', 'z.txt']));
		expect(document.querySelector('[data-file-upload-rejections]')).toBeNull();
	});

	it('sends nothing when it goes away before the browser read the folder', async () => {
		const { upload } = server();
		const { unmount: leave } = await render(FileUploadTest, { upload });
		let give = (_files: File) => {};
		const entry = {
			isFile: true,
			name: 'a.txt',
			fullPath: '/docs/a.txt',
			file: (done: typeof give) => (give = done)
		};
		const rest = [entry];
		const folder = {
			isDirectory: true,
			name: 'docs',
			createReader: () => ({
				readEntries: (done: (part: unknown[]) => void) => done(rest.splice(0))
			})
		};
		const items = [{ kind: 'file', webkitGetAsEntry: () => folder, getAsFile: () => null }];
		const event = new DragEvent('drop', { bubbles: true, cancelable: true });
		Object.defineProperty(event, 'dataTransfer', { value: { items, types: ['Files'], files: [] } });
		button('Drop files here').element().dispatchEvent(event);
		await new Promise((resolve) => setTimeout(resolve));

		await leave();
		give(file('a.txt'));
		await new Promise((resolve) => setTimeout(resolve));
		expect(upload).not.toHaveBeenCalled();
	});

	it('does nothing while it is disabled', async () => {
		await render(FileUploadTest, { disabled: true, defaultFiles: [{ id: '1', name: 'a' }] });
		expect((button('Choose files').element() as HTMLButtonElement).disabled).toBe(true);
		expect((button('Remove a').element() as HTMLButtonElement).disabled).toBe(true);
		await pick(file('b'));
		expect(names()).toEqual(['a']);
	});

	it('sends no file again while it is disabled', async () => {
		const { calls, upload } = server();
		const { rerender } = await render(FileUploadTest, { upload });
		await pick(file('a.txt'));
		await calls[0].fail();
		await rerender({ disabled: true });
		await expect.element(button('Retry a.txt')).toBeDisabled();
		await rerender({ disabled: false });
		await userEvent.click(button('Retry a.txt'));
		expect(calls).toHaveLength(2);
	});

	it('hydrates with no warning', { timeout: 30_000 }, async () => {
		const props = {
			defaultFiles: [{ id: '1', name: 'a.txt', size: 10, url: '/a.txt' }],
			name: 'doc'
		};
		const target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(
			'src/lib/file-upload/root/file-upload-test.svelte',
			props
		);
		document.body.append(target);
		expect(names()).toEqual(['a.txt']);
		const warn = vi.spyOn(console, 'warn');
		const app = hydrate(FileUploadTest, { target, props });
		flushSync();
		await tick();
		expect(warn.mock.calls).toEqual([]);
		expect(names()).toEqual(['a.txt']);
		await unmount(app);
		target.remove();
	});
});
