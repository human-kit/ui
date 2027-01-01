import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import LinkTest from './link-test.svelte';

// WebKit does not focus an `<a href>` with a click or with `Tab`: it is a setting of the user.
const webkit = server.browser === 'webkit';
async function tabToLink() {
	await userEvent.tab();
	if (webkit) link().focus();
}

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const link = () => byTestId('link') as HTMLAnchorElement;
const has = (name: string) => link().hasAttribute(name);

beforeEach(async () => {
	history.replaceState(null, '', location.pathname + location.search);
	await userEvent.hover(document.documentElement, { position: { x: 400, y: 880 } });
});

describe('Link.Root', () => {
	it('is a plain anchor', async () => {
		await render(LinkTest, { class: 'a', title: 'T', hreflang: 'es', download: 'file.csv' });
		expect(link().tagName).toBe('A');
		expect(link().getAttribute('href')).toBe('#target');
		expect(link().className).toBe('a');
		expect(link().title).toBe('T');
		expect(link().hreflang).toBe('es');
		expect(link().download).toBe('file.csv');
		for (const name of ['role', 'tabindex', 'target', 'rel', 'aria-current', 'aria-disabled']) {
			expect(has(name), name).toBe(false);
		}
		expect(byTestId('element').textContent).toBe('A');
		expect(await axeViolations()).toBe('');
	});

	it('goes to its address with a click and with Enter', async () => {
		await render(LinkTest);
		await userEvent.click(link());
		expect(location.hash).toBe('#target');
		history.replaceState(null, '', location.pathname + location.search);
		link().focus();
		await userEvent.keyboard('{Enter}');
		expect(location.hash).toBe('#target');
	});

	it('calls onclick once for a click and for Enter, and a handler can prevent the navigation', async () => {
		const onclick = vi.fn((event: MouseEvent) => event.preventDefault());
		await render(LinkTest, { onclick });
		await userEvent.click(link());
		link().focus();
		await userEvent.keyboard('{Enter}');
		expect(onclick).toHaveBeenCalledTimes(2);
		expect(location.hash).toBe('');
	});

	it('passes the attributes of SvelteKit to the anchor', async () => {
		const screen = await render(LinkTest, {
			'data-sveltekit-preload-data': 'tap',
			'data-sveltekit-replacestate': true,
			'data-sveltekit-noscroll': ''
		});
		expect(link().getAttribute('data-sveltekit-preload-data')).toBe('tap');
		expect(link().getAttribute('data-sveltekit-replacestate')).toBe('true');
		expect(link().getAttribute('data-sveltekit-noscroll')).toBe('');
		await screen.rerender({ 'data-sveltekit-preload-data': 'hover' });
		expect(link().getAttribute('data-sveltekit-preload-data')).toBe('hover');
	});

	it('follows a new address', async () => {
		const screen = await render(LinkTest);
		const before = link();
		await screen.rerender({ href: '#other' });
		expect(link().getAttribute('href')).toBe('#other');
		await screen.rerender({ href: null });
		expect(has('href')).toBe(false);
		await screen.rerender({ href: '#back' });
		expect(has('role')).toBe(false);
		expect(link()).toBe(before);
	});

	it('removes the element from its binding when it goes', async () => {
		const screen = await render(LinkTest);
		await screen.rerender({ mounted: false });
		expect(byTestId('element').textContent).toBe('none');
	});
});

describe('Link.Root states', () => {
	it('shows the hover, and gives it to the children', async () => {
		await render(LinkTest, { state: true });
		expect(link().textContent?.trim()).toBe('idle');
		await userEvent.hover(link());
		expect(link().getAttribute('data-hovered')).toBe('true');
		expect(link().textContent?.trim()).toBe('hovered');
		await userEvent.unhover(link());
		await expect.poll(() => has('data-hovered')).toBe(false);
	});

	it('shows the press of the pointer and of Enter, and not the one of Space', async () => {
		await render(LinkTest, { onclick: (event: MouseEvent) => event.preventDefault() });
		link().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
		await expect.poll(() => has('data-pressed')).toBe(true);
		link().dispatchEvent(new PointerEvent('pointercancel', { bubbles: true }));
		await expect.poll(() => has('data-pressed')).toBe(false);

		link().focus();
		await userEvent.keyboard('{Enter>}');
		await expect.poll(() => has('data-pressed')).toBe(true);
		await userEvent.keyboard('{/Enter}');
		await expect.poll(() => has('data-pressed')).toBe(false);
		await userEvent.keyboard('{ >}');
		expect(has('data-pressed')).toBe(false);
		await userEvent.keyboard('{/ }');
	});

	it.each(['#target', null])(
		'ends the press of a finger when the browser takes it, with the address %s',
		async (href) => {
			await render(LinkTest, { href });
			const touch = (type: string, target: EventTarget) =>
				target.dispatchEvent(
					new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', button: 0 })
				);
			touch('pointerdown', link());
			await expect.poll(() => has('data-pressed')).toBe(true);
			// A long press on an address opens the menu of the browser: nothing stops it.
			expect(has('data-touch-press')).toBe(href === null);
			touch('pointercancel', window);
			await expect.poll(() => has('data-pressed')).toBe(false);
		}
	);

	it('shows the focus, and the ring only for the keyboard', async () => {
		await render(LinkTest, { onclick: (event: MouseEvent) => event.preventDefault() });
		await userEvent.click(link());
		await expect.poll(() => has('data-focused')).toBe(!webkit);
		expect(has('data-focus-visible')).toBe(false);
		byTestId('before').focus();
		await expect.poll(() => has('data-focused')).toBe(false);
		await tabToLink();
		expect(document.activeElement).toBe(link());
		await expect.poll(() => has('data-focus-visible')).toBe(true);
	});
});

describe('Link.Root current and external', () => {
	it('marks the current page, or another kind of place', async () => {
		const screen = await render(LinkTest, { current: true, state: true });
		expect(link().getAttribute('aria-current')).toBe('page');
		expect(link().getAttribute('data-current')).toBe('true');
		expect(link().textContent?.trim()).toBe('current');
		await screen.rerender({ current: 'step' });
		expect(link().getAttribute('aria-current')).toBe('step');
		await screen.rerender({ current: false });
		expect(has('aria-current')).toBe(false);
		expect(has('data-current')).toBe(false);
	});

	it('opens an external address in a new tab', async () => {
		const screen = await render(LinkTest, { external: true, href: 'https://example.com' });
		expect(link().target).toBe('_blank');
		expect(link().rel).toBe('external noopener');
		expect(link().getAttribute('data-external')).toBe('true');
		await screen.rerender({ target: '_self', rel: 'nofollow' });
		expect(link().target).toBe('_self');
		expect(link().rel).toBe('nofollow');
		await screen.rerender({ external: false, target: undefined, rel: undefined });
		expect(has('target')).toBe(false);
		expect(has('rel')).toBe(false);
	});
});

describe('Link.Root disabled', () => {
	it('is a link that is not available, with no address and no tab stop', async () => {
		const onclick = vi.fn();
		const onparent = vi.fn();
		const screen = await render(LinkTest, { disabled: true, onclick });
		document.addEventListener('click', onparent);
		await expect
			.element(screen.getByRole('link', { name: 'Orders', disabled: true }))
			.toBeInTheDocument();
		expect(has('href')).toBe(false);
		expect(has('tabindex')).toBe(false);
		link().focus();
		expect(document.activeElement).not.toBe(link());
		link().click();
		await userEvent.hover(link());
		expect(onclick).not.toHaveBeenCalled();
		expect(onparent.mock.lastCall?.[0].defaultPrevented).toBe(true);
		document.removeEventListener('click', onparent);
		expect(has('data-hovered')).toBe(false);
		expect(location.hash).toBe('');
		expect(await axeViolations()).toBe('');
		await screen.rerender({ disabled: false });
		expect(link().getAttribute('href')).toBe('#target');
		expect(has('role')).toBe(false);
	});

	it('keeps the focus when it turns off, until the user leaves', async () => {
		const screen = await render(LinkTest);
		byTestId('before').focus();
		await tabToLink();
		await screen.rerender({ disabled: true });
		await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
		expect(document.activeElement).toBe(link());
		expect(has('data-focus-visible')).toBe(true);
		await userEvent.keyboard('{Enter}');
		expect(location.hash).toBe('');
		byTestId('before').focus();
		await expect.poll(() => has('tabindex')).toBe(false);
		expect(has('data-focused')).toBe(false);
	});
});

describe('Link.Root without an address', () => {
	it('is a link for the keyboard and for the screen reader', async () => {
		const onclick = vi.fn();
		const screen = await render(LinkTest, { href: null, onclick });
		await expect.element(screen.getByRole('link', { name: 'Orders' })).toBeInTheDocument();
		byTestId('before').focus();
		await userEvent.tab();
		expect(document.activeElement).toBe(link());
		await userEvent.keyboard('{Enter}');
		expect(onclick).toHaveBeenCalledTimes(1);
		await userEvent.keyboard(' ');
		expect(onclick).toHaveBeenCalledTimes(1);
		await userEvent.click(link());
		expect(onclick).toHaveBeenCalledTimes(2);
		expect(await axeViolations()).toBe('');
	});

	it('does not click when a keydown handler prevents the key', async () => {
		const onclick = vi.fn();
		const onkeydown = (event: KeyboardEvent) => event.preventDefault();
		await render(LinkTest, { href: null, onclick, onkeydown });
		link().focus();
		await userEvent.keyboard('{Enter}');
		expect(onclick).not.toHaveBeenCalled();
	});

	it('takes a role and a tabindex of the consumer', async () => {
		await render(LinkTest, { href: null, role: 'menuitem', tabindex: -1 });
		expect(link().getAttribute('role')).toBe('menuitem');
		expect(link().tabIndex).toBe(-1);
	});
});
