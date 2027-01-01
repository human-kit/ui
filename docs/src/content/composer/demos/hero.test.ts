import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import Hero from './hero.svelte';
import InlineImages from './inline-images.svelte';
// The styles of the site: the one line of tools and its scroll live in the Tailwind classes.
import '../../../app.css';

// The demo of the docs page, driven as a user does: send, the counter, the link form and the
// line of tools on a narrow screen.

async function setup() {
	const screen = await render(Hero);
	return {
		screen,
		message: screen.getByRole('textbox', { name: 'Message' }),
		send: screen.getByRole('button', { name: 'Send' })
	};
}

describe('Composer demo', () => {
	it('sends only a message with content, and keeps the focus in the editor', async () => {
		const { screen, message, send } = await setup();
		await expect.element(send).toHaveAttribute('aria-disabled', 'true');

		await message.click();
		await userEvent.keyboard('Hello');
		await expect.element(send).not.toHaveAttribute('aria-disabled');
		await send.click();

		await expect.element(screen.getByRole('listitem')).toMatchTextContent('Hello');
		await expect.element(message).toMatchTextContent('');
		expect(document.activeElement).toBe(message.element());
	});

	it('keeps a placeholder that is too long on one line, in its box', async () => {
		const { message } = await setup();
		const editor = message.element() as HTMLElement;
		const paragraph = editor.querySelector<HTMLElement>('p[data-placeholder]')!;
		const line = paragraph.clientHeight;

		editor.style.width = '30px';
		// The line of the caret stays at the top: the placeholder takes no space.
		expect(paragraph.clientHeight).toBe(line);
		expect(getComputedStyle(paragraph, '::before').textOverflow).toBe('ellipsis');
	});

	it('shows the counter only near the limit', async () => {
		const { screen, message } = await setup();
		await message.click();
		await userEvent.keyboard('Hello');
		expect(screen.getByText('characters left').query()).toBeNull();

		document.execCommand('insertText', false, 'a'.repeat(460));
		await expect.element(screen.getByText('35 characters left')).toBeInTheDocument();
		await expect
			.element(screen.getByRole('status'))
			.toMatchTextContent('You are near the character limit.');
	});

	it('adds, refuses and removes a link', async () => {
		const { screen, message } = await setup();
		await message.click();
		await userEvent.keyboard('Docs{Shift>}{Home}{/Shift}');
		await screen.getByRole('button', { name: 'Link' }).click();

		const url = screen.getByRole('textbox', { name: 'Link URL' });
		await expect.poll(() => document.activeElement).toBe(url.element());
		await userEvent.keyboard('javascript:x{Enter}');
		await expect.element(screen.getByRole('alert')).toBeInTheDocument();
		await expect.element(url).toHaveAttribute('aria-invalid', 'true');

		await url.fill('example.com');
		await userEvent.keyboard('{Enter}');
		await expect
			.element(screen.getByRole('link', { name: 'Docs' }))
			.toHaveAttribute('href', 'https://example.com');
		expect(document.activeElement).toBe(message.element());

		await screen.getByRole('button', { name: 'Edit link' }).click();
		await screen.getByRole('button', { name: 'Remove link' }).click();
		await expect.poll(() => screen.getByRole('link').query()).toBeNull();
		expect(url.query()).toBeNull();
	});

	it('shows why a file was refused, until the next accepted file or change of the text', async () => {
		const { screen, message } = await setup();
		const editor = message.element() as HTMLElement;
		const drop = (...files: File[]) => {
			const data = new DataTransfer();
			for (const file of files) data.items.add(file);
			const { left, top } = editor.getBoundingClientRect();
			const init = { dataTransfer: data, clientX: left + 20, clientY: top + 16 };
			editor.dispatchEvent(new DragEvent('drop', { ...init, bubbles: true, cancelable: true }));
		};
		const pdf = new File(['%PDF'], 'report.pdf', { type: 'application/pdf' });
		const image = new File(['x'], 'photo.png', { type: 'image/png' });
		// In the demo only: the announcement of the composer has the same text, outside it.
		const demo = page.elementLocator(screen.container);
		const notice = () => demo.getByText('report.pdf is not a permitted type of file');
		const top = editor.getBoundingClientRect().top;

		// The accepted file of the same drop does not take the notice away.
		drop(pdf, image);
		await expect.element(notice()).toBeVisible();
		expect(notice().element().closest('[aria-live], [role="status"], [role="alert"]')).toBeNull();
		expect(editor.getBoundingClientRect().top).toBe(top);
		// Inside the box of the demo, thus it covers nothing of the page.
		const box = screen.container.firstElementChild!.getBoundingClientRect();
		expect(notice().element().getBoundingClientRect().bottom).toBeLessThanOrEqual(box.bottom);

		await message.click();
		await userEvent.keyboard('a');
		await expect.poll(() => notice().query()).toBeNull();

		drop(pdf);
		await expect.element(notice()).toBeVisible();
		drop(image);
		await expect.poll(() => notice().query()).toBeNull();
	});

	it.each([
		['the hero demo', Hero, 'Message'],
		['the inline images demo', InlineImages, 'Comment']
	])('keeps the notice of a very long file name in its room, in %s', async (_name, Demo, label) => {
		const name = `WhatsApp-Image-2025-11-21-at-14.32.55_${'2f9c1b7e4a6d8c0f'.repeat(4)}.pdf`;
		const pdf = new File(['%PDF'], name, { type: 'application/pdf' });
		try {
			for (const width of [320, 390, 1280]) {
				await page.viewport(width, 800);
				const screen = await render(Demo);
				const editor = screen.getByRole('textbox', { name: label }).element() as HTMLElement;
				const root = screen.container.firstElementChild!;
				const height = root.getBoundingClientRect().height;
				const data = new DataTransfer();
				data.items.add(pdf);
				data.items.add(new File(['%PDF'], 'second.pdf', { type: 'application/pdf' }));
				const paste = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
				Object.defineProperty(paste, 'clipboardData', { value: data });
				editor.dispatchEvent(paste);

				await expect.poll(() => root.querySelector('p[title]')).not.toBeNull();
				const notice = root.querySelector<HTMLElement>('p[title]')!;
				expect(notice.scrollHeight).toBeLessThanOrEqual(notice.clientHeight);
				expect(notice.scrollWidth).toBeLessThanOrEqual(notice.clientWidth);
				expect(notice.textContent).toContain('is not a permitted type of file (and 1 more)');
				expect(notice.title).toContain(name);
				expect(root.getBoundingClientRect().height).toBe(height);
				screen.unmount();
			}
		} finally {
			await page.viewport(414, 896);
		}
	});

	it('keeps the tools on one line, and the keyboard reaches the tools out of view', async () => {
		const { screen, message } = await setup();
		screen.container.style.width = '300px';
		const toolbar = screen.getByRole('toolbar').element();
		expect(toolbar.clientHeight).toBeLessThan(48);
		expect(toolbar.scrollWidth).toBeGreaterThan(toolbar.clientWidth);

		await message.click();
		await userEvent.keyboard('{Tab}{Tab}{End}');
		const last = screen.getByRole('button', { name: 'Redo' }).element();
		expect(document.activeElement).toBe(last);
		await expect
			.poll(() => last.getBoundingClientRect().right)
			.toBeLessThanOrEqual(toolbar.getBoundingClientRect().right + 1);
	});
});
