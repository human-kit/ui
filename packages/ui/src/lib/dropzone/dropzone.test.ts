import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import { expectNoFalseFocusAttributes } from '../test-utils/focus-contract.js';
import DropzoneTest from './dropzone-test.svelte';

function fileInput() {
	return document.querySelector<HTMLInputElement>('input[type="file"]')!;
}

function pickFiles(input: HTMLInputElement, ...picked: File[]) {
	const transfer = new DataTransfer();
	for (const file of picked) transfer.items.add(file);
	input.files = transfer.files;
	input.dispatchEvent(new Event('change', { bubbles: true }));
}

function dropFiles(target: HTMLElement, ...dropped: File[]) {
	const transfer = new DataTransfer();
	for (const file of dropped) transfer.items.add(file);
	const event = new DragEvent('drop', { bubbles: true });
	Object.defineProperty(event, 'dataTransfer', { value: transfer });
	target.dispatchEvent(event);
}

function dispatchDrag(target: HTMLElement, type: 'dragenter' | 'dragleave') {
	const transfer = new DataTransfer();
	transfer.items.add(new File(['x'], 'x.txt', { type: 'text/plain' }));
	// `relatedTarget` is left null on purpose: WebKit never sets it on drag events.
	const event = new DragEvent(type, { bubbles: true });
	Object.defineProperty(event, 'dataTransfer', { value: transfer });
	target.dispatchEvent(event);
}

describe('Dropzone', () => {
	it('renders a button surface with the hidden file input', async () => {
		const screen = await render(DropzoneTest);
		const button = screen.getByRole('button', { name: 'Attachments' });

		expect(button.element()?.tagName).toBe('BUTTON');
		expect(button.element()?.getAttribute('data-dropzone-root')).toBe('true');
		expect(fileInput().getAttribute('aria-hidden')).toBe('true');
		expect(fileInput().tabIndex).toBe(-1);
	});

	it('emits picked files from the hidden input', async () => {
		const onFilesPicked = vi.fn();
		await render(DropzoneTest, { multiple: true, onFilesPicked });

		pickFiles(
			fileInput(),
			new File(['a'], 'a.txt', { type: 'text/plain' }),
			new File(['b'], 'b.txt', { type: 'text/plain' })
		);

		expect(onFilesPicked).toHaveBeenCalledTimes(1);
		const files = onFilesPicked.mock.calls[0]?.[0] as File[];
		expect(files.map((file) => file.name)).toEqual(['a.txt', 'b.txt']);
	});

	it('gives all of the files to onFiles, and the data of a drop', async () => {
		const onFiles = vi.fn();
		const onFilesPicked = vi.fn();
		const screen = await render(DropzoneTest, { accept: '.txt', onFiles, onFilesPicked });
		const files = ['a.txt', 'b.txt', 'c.exe'].map((name) => new File(['x'], name));

		pickFiles(fileInput(), ...files);
		dropFiles(
			screen.getByRole('button', { name: 'Attachments' }).element() as HTMLElement,
			files[2]
		);

		expect(onFiles.mock.calls.map(([all]) => all.length)).toEqual([3, 1]);
		expect(onFiles.mock.calls[0][1]).toBeUndefined();
		expect(onFiles.mock.calls[1][1].types).toContain('Files');
		expect(onFilesPicked).toHaveBeenCalledTimes(1);
		expect(onFilesPicked.mock.calls[0][0]).toHaveLength(1);
	});

	it('keeps only the first file when multiple is false', async () => {
		const onFilesPicked = vi.fn();
		await render(DropzoneTest, { onFilesPicked });

		pickFiles(
			fileInput(),
			new File(['a'], 'a.txt', { type: 'text/plain' }),
			new File(['b'], 'b.txt', { type: 'text/plain' })
		);

		const files = onFilesPicked.mock.calls[0]?.[0] as File[];
		expect(files.map((file) => file.name)).toEqual(['a.txt']);
	});

	it('filters out files that do not match accept', async () => {
		const onFilesPicked = vi.fn();
		await render(DropzoneTest, { accept: '.pdf,image/*', multiple: true, onFilesPicked });

		pickFiles(
			fileInput(),
			new File(['a'], 'doc.pdf', { type: 'application/pdf' }),
			new File(['b'], 'pic.png', { type: 'image/png' }),
			new File(['c'], 'note.txt', { type: 'text/plain' })
		);

		const files = onFilesPicked.mock.calls[0]?.[0] as File[];
		expect(files.map((file) => file.name)).toEqual(['doc.pdf', 'pic.png']);
	});

	it.each(['*/*', '*'])(
		'takes each file with the accept %s, as the picker does',
		async (accept) => {
			const onFilesPicked = vi.fn();
			const onFilesRejected = vi.fn();
			await render(DropzoneTest, { accept, multiple: true, onFilesPicked, onFilesRejected });

			pickFiles(
				fileInput(),
				new File(['a'], 'doc.pdf', { type: 'application/pdf' }),
				new File(['b'], 'no-type')
			);

			const files = onFilesPicked.mock.calls[0]?.[0] as File[];
			expect(files.map((file) => file.name)).toEqual(['doc.pdf', 'no-type']);
			expect(onFilesRejected).not.toHaveBeenCalled();
		}
	);

	it('opens the picker when the surface is clicked', async () => {
		const screen = await render(DropzoneTest);
		const click = vi.spyOn(fileInput(), 'click');

		await screen.getByRole('button', { name: 'Attachments' }).click();

		expect(click).toHaveBeenCalled();
	});

	it('lets the consumer cancel opening the picker via preventDefault', async () => {
		const onClick = vi.fn((event: MouseEvent) => event.preventDefault());
		const screen = await render(DropzoneTest, { onClick });
		const click = vi.spyOn(fileInput(), 'click');

		await screen.getByRole('button', { name: 'Attachments' }).click();

		expect(onClick).toHaveBeenCalledTimes(1);
		expect(click).not.toHaveBeenCalled();
	});

	it('emits rejected files when accept filters everything out', async () => {
		const onFilesPicked = vi.fn();
		const onFilesRejected = vi.fn();
		const screen = await render(DropzoneTest, {
			accept: 'image/*',
			onFilesPicked,
			onFilesRejected
		});
		const button = screen.getByRole('button', { name: 'Attachments' }).element() as HTMLElement;

		dropFiles(button, new File(['x'], 'note.txt', { type: 'text/plain' }));

		expect(onFilesPicked).not.toHaveBeenCalled();
		expect(onFilesRejected).toHaveBeenCalledTimes(1);
		const rejected = onFilesRejected.mock.calls[0]?.[0] as File[];
		expect(rejected.map((file) => file.name)).toEqual(['note.txt']);
	});

	it('emits rejected files from the hidden input alongside accepted ones', async () => {
		const onFilesPicked = vi.fn();
		const onFilesRejected = vi.fn();
		await render(DropzoneTest, {
			accept: 'image/*',
			multiple: true,
			onFilesPicked,
			onFilesRejected
		});

		pickFiles(
			fileInput(),
			new File(['a'], 'pic.png', { type: 'image/png' }),
			new File(['b'], 'note.txt', { type: 'text/plain' })
		);

		const picked = onFilesPicked.mock.calls[0]?.[0] as File[];
		expect(picked.map((file) => file.name)).toEqual(['pic.png']);
		const rejected = onFilesRejected.mock.calls[0]?.[0] as File[];
		expect(rejected.map((file) => file.name)).toEqual(['note.txt']);
	});

	it('emits dropped files and clears the drop-target state', async () => {
		const onFilesPicked = vi.fn();
		const screen = await render(DropzoneTest, { onFilesPicked });
		const button = screen.getByRole('button', { name: 'Attachments' }).element() as HTMLElement;

		dropFiles(button, new File(['x'], 'dropped.txt', { type: 'text/plain' }));

		const files = onFilesPicked.mock.calls[0]?.[0] as File[];
		expect(files.map((file) => file.name)).toEqual(['dropped.txt']);
		expect(button.getAttribute('data-drop-target')).toBeNull();
	});

	it('keeps the drop-target highlight while crossing children (null relatedTarget)', async () => {
		const screen = await render(DropzoneTest);
		const button = screen.getByRole('button', { name: 'Attachments' }).element() as HTMLElement;
		const child = button.querySelector('[data-state-dragging]') as HTMLElement;

		dispatchDrag(button, 'dragenter');
		await expect.poll(() => button.getAttribute('data-drop-target')).toBe('true');

		// Entering a child fires dragenter (bubbles) then dragleave on the zone.
		dispatchDrag(child, 'dragenter');
		dispatchDrag(button, 'dragleave');
		await expect.poll(() => button.getAttribute('data-drop-target')).toBe('true');

		// Leaving the zone entirely balances the counter and clears the highlight.
		dispatchDrag(button, 'dragleave');
		await expect.poll(() => button.getAttribute('data-drop-target')).toBeNull();
	});

	it('does not pick or open when disabled', async () => {
		const onFilesPicked = vi.fn();
		const screen = await render(DropzoneTest, { disabled: true, onFilesPicked });
		const button = screen.getByRole('button', { name: 'Attachments' });

		expect(button.element()?.hasAttribute('disabled')).toBe(true);
		expect(button.element()?.getAttribute('data-disabled')).toBe('true');
		// Defense in depth: the hidden input is disabled too, so a programmatic
		// `.click()` on it cannot open the picker either.
		expect(fileInput().disabled).toBe(true);

		dropFiles(button.element() as HTMLElement, new File(['x'], 'x.txt', { type: 'text/plain' }));
		expect(onFilesPicked).not.toHaveBeenCalled();
	});

	it('exposes hovered through the render state and data attribute', async () => {
		const screen = await render(DropzoneTest);
		const button = screen.getByRole('button', { name: 'Attachments' }).element() as HTMLElement;
		const probe = button.querySelector('[data-state-hovered]') as HTMLElement;

		expect(probe.getAttribute('data-state-hovered')).toBe('false');

		button.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }));
		await expect.poll(() => probe.getAttribute('data-state-hovered')).toBe('true');
		await expect.poll(() => button.getAttribute('data-hovered')).toBe('true');

		button.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
		await expect.poll(() => probe.getAttribute('data-state-hovered')).toBe('false');
		await expect.poll(() => button.getAttribute('data-hovered')).toBeNull();
	});

	it('filters out directory entries when the drop exposes webkitGetAsEntry', async () => {
		const onFilesPicked = vi.fn();
		const screen = await render(DropzoneTest, { multiple: true, onFilesPicked });
		const button = screen.getByRole('button', { name: 'Attachments' }).element() as HTMLElement;

		const folderFile = new File([''], 'folder', { type: '' });
		const realFile = new File(['x'], 'real.txt', { type: 'text/plain' });
		const items = [
			{ kind: 'file', webkitGetAsEntry: () => ({ isFile: false }), getAsFile: () => folderFile },
			{ kind: 'file', webkitGetAsEntry: () => ({ isFile: true }), getAsFile: () => realFile }
		];
		const transfer = new DataTransfer();
		transfer.items.add(folderFile);
		transfer.items.add(realFile);
		const event = new DragEvent('drop', { bubbles: true });
		Object.defineProperty(event, 'dataTransfer', {
			value: { items, files: transfer.files, types: ['Files'] }
		});
		button.dispatchEvent(event);

		expect(onFilesPicked).toHaveBeenCalledTimes(1);
		const files = onFilesPicked.mock.calls[0]?.[0] as File[];
		expect(files.map((file) => file.name)).toEqual(['real.txt']);
	});

	it('emits pasted files from clipboardData through the accept filter', async () => {
		const onFilesPicked = vi.fn();
		const onFilesRejected = vi.fn();
		const screen = await render(DropzoneTest, {
			accept: 'image/*',
			multiple: true,
			onFilesPicked,
			onFilesRejected
		});
		const button = screen.getByRole('button', { name: 'Attachments' }).element() as HTMLElement;

		const transfer = new DataTransfer();
		transfer.items.add(new File(['a'], 'pasted.png', { type: 'image/png' }));
		transfer.items.add(new File(['b'], 'note.txt', { type: 'text/plain' }));
		const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
		Object.defineProperty(event, 'clipboardData', { value: transfer });
		button.dispatchEvent(event);

		expect(event.defaultPrevented).toBe(true);
		const files = onFilesPicked.mock.calls[0]?.[0] as File[];
		expect(files.map((file) => file.name)).toEqual(['pasted.png']);
		const rejected = onFilesRejected.mock.calls[0]?.[0] as File[];
		expect(rejected.map((file) => file.name)).toEqual(['note.txt']);
	});

	it('ignores paste when disabled or without files', async () => {
		const onFilesPicked = vi.fn();
		const screen = await render(DropzoneTest, { disabled: true, onFilesPicked });
		const button = screen.getByRole('button', { name: 'Attachments' }).element() as HTMLElement;

		const transfer = new DataTransfer();
		transfer.items.add(new File(['a'], 'pasted.png', { type: 'image/png' }));
		const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
		Object.defineProperty(event, 'clipboardData', { value: transfer });
		button.dispatchEvent(event);

		expect(event.defaultPrevented).toBe(false);
		expect(onFilesPicked).not.toHaveBeenCalled();
	});

	it('sets focus-visible on keyboard focus', async () => {
		const screen = await render(DropzoneTest);
		const button = screen.getByRole('button', { name: 'Attachments' });

		await userEvent.tab();
		await userEvent.tab();

		await expect.poll(() => button.element()?.getAttribute('data-focus-visible')).toBe('true');
		expectNoFalseFocusAttributes(document);
	});

	it('exposes the announcement through a polite live region', async () => {
		await render(DropzoneTest, { announcement: '2 archivos agregados' });
		const status = document.querySelector('[role="status"]');

		expect(status?.getAttribute('aria-live')).toBe('polite');
		expect(status?.textContent).toBe('2 archivos agregados');
	});
});
