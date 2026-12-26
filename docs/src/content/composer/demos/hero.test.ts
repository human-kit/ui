import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Hero from './hero.svelte';
// The styles of the site: the one line of tools and its scroll live in the Tailwind classes.
import '../../../app.css';

// The demo of the docs page, driven as a user does: send, the counter, the link form and the
// line of tools on a narrow screen.

function setup() {
	const screen = render(Hero);
	return {
		screen,
		message: screen.getByRole('textbox', { name: 'Message' }),
		send: screen.getByRole('button', { name: 'Send' })
	};
}

describe('Composer demo', () => {
	it('sends only a message with content, and keeps the focus in the editor', async () => {
		const { screen, message, send } = setup();
		await expect.element(send).toHaveAttribute('aria-disabled', 'true');

		await message.click();
		await userEvent.keyboard('Hello');
		await expect.element(send).not.toHaveAttribute('aria-disabled');
		await send.click();

		await expect.element(screen.getByRole('listitem')).toHaveTextContent('Hello');
		await expect.element(message).toHaveTextContent('');
		expect(document.activeElement).toBe(message.element());
	});

	it('keeps a placeholder that is too long on one line, in its box', async () => {
		const { message } = setup();
		const editor = message.element() as HTMLElement;
		const paragraph = editor.querySelector<HTMLElement>('p[data-placeholder]')!;
		const line = paragraph.clientHeight;

		editor.style.width = '30px';
		// The line of the caret stays at the top: the placeholder takes no space.
		expect(paragraph.clientHeight).toBe(line);
		expect(getComputedStyle(paragraph, '::before').textOverflow).toBe('ellipsis');
	});

	it('shows the counter only near the limit', async () => {
		const { screen, message } = setup();
		await message.click();
		await userEvent.keyboard('Hello');
		expect(screen.getByText('characters left').query()).toBeNull();

		document.execCommand('insertText', false, 'a'.repeat(460));
		await expect.element(screen.getByText('35 characters left')).toBeInTheDocument();
		await expect
			.element(screen.getByRole('status'))
			.toHaveTextContent('You are near the character limit.');
	});

	it('adds, refuses and removes a link', async () => {
		const { screen, message } = setup();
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

	it('keeps the tools on one line, and the keyboard reaches the tools out of view', async () => {
		const { screen, message } = setup();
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
