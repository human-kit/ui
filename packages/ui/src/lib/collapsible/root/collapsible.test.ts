import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CollapsibleTest from './collapsible-test.svelte';
import {
	expectSettledClosed,
	expectOpenWithoutMotion,
	expectSettledOpen,
	installCollapseStyles
} from '../../test-utils/collapse-open.js';

describe('Collapsible', () => {
	it('links the trigger and panel with accessible ARIA attributes', async () => {
		const screen = await render(CollapsibleTest, { defaultOpen: true });
		const trigger = screen.getByRole('button', { name: 'Details' });
		const panel = document.querySelector<HTMLElement>('[data-testid="panel"]');

		await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect.element(trigger).toHaveAttribute('aria-controls', panel!.id);
		expect(panel?.hidden).toBe(false);
		expect(document.body.textContent).toContain('Panel content');
	});

	it('paints the hover, press and focus state of the trigger', async () => {
		const screen = await render(CollapsibleTest, { defaultOpen: false });
		const trigger = screen.getByRole('button', { name: 'Details' });
		const element = trigger.element() as HTMLButtonElement;

		expect(element.getAttribute('data-button-root')).toBe('true');
		// The trigger renders no live region next to it: it is never pending.
		expect(element.nextElementSibling?.getAttribute('role')).not.toBe('status');

		await userEvent.hover(trigger);
		await expect.element(trigger).toHaveAttribute('data-hovered', 'true');
		await userEvent.unhover(trigger);
		await expect.element(trigger).not.toHaveAttribute('data-hovered');

		element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
		await expect.element(trigger).toHaveAttribute('data-pressed', 'true');
		element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
		await expect.element(trigger).not.toHaveAttribute('data-pressed');

		await userEvent.keyboard('{Tab}');
		await expect.element(trigger).toHaveAttribute('data-focused', 'true');
		await expect.element(trigger).toHaveAttribute('data-focus-visible', 'true');
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		await expect.element(trigger).not.toHaveAttribute('data-focused');
	});

	it('calls the pointer and focus handlers of the consumer', async () => {
		const calls: string[] = [];
		const screen = await render(CollapsibleTest, {
			defaultOpen: false,
			triggerProps: {
				onpointerdown: () => calls.push('pointerdown'),
				onmouseover: () => calls.push('mouseover'),
				onfocusin: () => calls.push('focusin')
			}
		});
		const trigger = screen.getByRole('button', { name: 'Details' });

		await userEvent.click(trigger);
		expect(calls).toEqual(expect.arrayContaining(['pointerdown', 'mouseover', 'focusin']));
	});

	it('toggles the panel open and closed', async () => {
		const screen = await render(CollapsibleTest, { defaultOpen: false });
		const trigger = screen.getByRole('button', { name: 'Details' });
		const panel = document.querySelector<HTMLElement>('[data-testid="panel"]');

		expect(panel?.hidden).toBe(true);
		expect(panel?.hasAttribute('inert')).toBe(true);

		await userEvent.click(trigger);
		await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect.poll(() => panel?.hidden).toBe(false);

		await userEvent.click(trigger);
		await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
		await expect.poll(() => panel?.hidden).toBe(true);
	});

	it('does not toggle when disabled', async () => {
		const screen = await render(CollapsibleTest, { disabled: true });
		const trigger = screen.getByRole('button', { name: 'Details' });

		await expect.element(trigger).toBeDisabled();
		await userEvent.click(trigger, { force: true });
		await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	it('supports controlled open, bind:open updates, and onOpenChange', async () => {
		const screen = await render(CollapsibleTest, {
			controlled: true,
			open: false,
			showControls: true
		});
		const trigger = screen.getByRole('button', { name: 'Details' });

		await userEvent.click(trigger);
		await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');
		expect(document.querySelector('[data-testid="open-state"]')?.textContent).toBe('true');
		expect(document.querySelector('[data-testid="change-log"]')?.textContent).toBe('[true]');

		await userEvent.click(screen.getByTestId('set-closed'));
		await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	it('keeps the UI unchanged in controlled mode when the parent ignores onOpenChange', async () => {
		const screen = await render(CollapsibleTest, {
			controlled: true,
			open: false,
			applyChanges: false
		});
		const trigger = screen.getByRole('button', { name: 'Details' });

		await userEvent.click(trigger);

		await expect
			.poll(() => document.querySelector('[data-testid="change-log"]')?.textContent)
			.toBe('[true]');
		await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	it('keeps the panel mounted (hidden) at rest when forceMount is set', async () => {
		await render(CollapsibleTest, { defaultOpen: false, forceMount: true });
		const panel = document.querySelector<HTMLElement>('[data-testid="panel"]');

		// forceMount: the content stays in the DOM even while closed...
		expect(panel?.textContent).toContain('Panel content');
		// ...hidden at rest (only un-hidden while it animates), and out of the a11y tree via inert.
		expect(panel?.hidden).toBe(true);
		expect(panel?.hasAttribute('inert')).toBe(true);
		expect(panel?.getAttribute('data-closed')).toBe('true');
	});

	it('toggles with keyboard activation', async () => {
		const screen = await render(CollapsibleTest, { defaultOpen: false });
		const trigger = screen.getByRole('button', { name: 'Details' });

		trigger.element()?.focus();
		await userEvent.keyboard('{Enter}');
		await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');

		await userEvent.keyboard(' ');
		await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	describe('finishes the open', () => {
		let removeStyles: (() => void) | undefined;
		afterEach(() => removeStyles?.());

		for (const controlled of [false, true]) {
			it(`opens to the content, closes and opens again (${controlled ? 'controlled' : 'uncontrolled'})`, async () => {
				removeStyles = installCollapseStyles('collapsible');
				const screen = await render(CollapsibleTest, { controlled });
				const trigger = screen.getByRole('button', { name: 'Details' });
				const panel = document.querySelector<HTMLElement>('[data-testid="panel"]')!;
				await expectSettledClosed(panel);

				await userEvent.click(trigger);
				await expectSettledOpen(panel);
				expect(panel.textContent).toContain('Panel content');

				await userEvent.click(trigger);
				await expectSettledClosed(panel);

				await userEvent.click(trigger);
				await expectSettledOpen(panel);
			});
		}

		// The client mounts a panel open from the start (`defaultOpen`, in a dialog or a drawer
		// that renders it on each open) at its full height, without a transition from 0.
		it('mounts open at its full height, with nothing to animate', async () => {
			removeStyles = installCollapseStyles('collapsible', 300);
			await render(CollapsibleTest, { defaultOpen: true });
			const panel = document.querySelector<HTMLElement>('[data-testid="panel"]')!;
			await expectOpenWithoutMotion(panel, 'collapsible');
		});
	});
});
