import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from '../root/mention-test.svelte';

function popup() {
	return document.querySelector('[data-mention-popup]') as HTMLElement | null;
}

function field() {
	return document.querySelector('[data-mention-field]') as HTMLTextAreaElement;
}

describe('Mention.Popup', () => {
	it('is not in the DOM while the suggestions are closed', async () => {
		await render(MentionTest);
		expect(popup()).toBeNull();
	});

	it('opens in a portal, positioned with a fixed strategy, with its state', async () => {
		await render(MentionTest);
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await expect.poll(popup).not.toBeNull();
		const element = popup()!;
		expect(element.parentElement?.closest('[data-mention-field]')).toBeNull();
		expect(element.getAttribute('role')).toBe('presentation');
		expect(element.getAttribute('data-state')).toBe('open');
		expect(element.getAttribute('data-trigger')).toBe('@');
		expect(element.style.position).toBe('fixed');
		expect(element.getAttribute('data-testid')).toBe('popup');
		await expect.poll(() => element.getAttribute('data-placement')).toBe('bottom');
		expect(Number(element.style.zIndex)).toBeGreaterThan(0);
	});

	it('keeps the focus in the field on a press in the popup', async () => {
		await render(MentionTest);
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await expect.poll(popup).not.toBeNull();
		const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
		popup()!.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
		expect(document.activeElement).toBe(field());
	});

	it('goes away when the suggestions close', async () => {
		await render(MentionTest);
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await expect.poll(popup).not.toBeNull();
		await userEvent.keyboard('{Escape}');
		await expect.poll(popup).toBeNull();
	});
});
