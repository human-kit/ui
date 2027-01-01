import { expect } from 'vitest';
import type { Component } from 'svelte';
import { render } from 'vitest-browser-svelte';
import type { ComposerContext } from '../composer/root/context.svelte.js';

/**
 * Renders a composer harness (a component with an `onContext` prop) and waits for the editor
 * view to mount.
 */
export async function setupComposer(
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	harness: Component<any>,
	props: Record<string, unknown> = {}
) {
	let context: ComposerContext | undefined;
	const screen = await render(harness, {
		...props,
		onContext: (value: ComposerContext) => (context = value)
	});
	await expect.poll(() => context?.view).toBeTruthy();
	const composer = context as ComposerContext;
	const content = document.querySelector<HTMLElement>('[data-testid="content"]') as HTMLElement;
	return { screen, composer, content };
}

export function byTestId<T extends HTMLElement = HTMLElement>(id: string): T {
	const element = document.querySelector<T>(`[data-testid="${id}"]`);
	expect(element).not.toBeNull();
	return element as T;
}

/** A paragraph document with the text. */
export function textDoc(text: string) {
	return {
		type: 'doc',
		content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : undefined }]
	};
}

/** The clipboard event that a browser sends, with `data` as its clipboard. */
export function clipboardEvent(type: 'copy' | 'cut' | 'paste', data: DataTransfer) {
	const event = new ClipboardEvent(type, { clipboardData: data, bubbles: true, cancelable: true });
	// Firefox ignores `clipboardData` and gives the event an empty clipboard.
	if (event.clipboardData !== data) {
		Object.defineProperty(event, 'clipboardData', { value: data });
	}
	return event;
}

/** Pastes HTML (and optional text) into the element, as a clipboard paste does. */
export function pasteHTML(target: HTMLElement, html: string, text = '') {
	const data = new DataTransfer();
	data.setData('text/html', html);
	if (text) data.setData('text/plain', text);
	target.dispatchEvent(clipboardEvent('paste', data));
}

/** Pastes files into the element. */
export function pasteFiles(target: HTMLElement, files: File[]) {
	const data = new DataTransfer();
	for (const file of files) data.items.add(file);
	target.dispatchEvent(clipboardEvent('paste', data));
}

export function imageFile(name = 'photo.png') {
	return new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });
}
