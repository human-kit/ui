import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TooltipAttributesTest from './tooltip-attributes-test.svelte';

function byTestId(id: string): HTMLElement {
	const element = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
	if (!element) throw new Error(`No element with data-testid="${id}"`);
	return element;
}

describe('Tooltip attributes', () => {
	it('renders the trigger as a button with the attributes of the consumer and its own', async () => {
		await render(TooltipAttributesTest);
		const trigger = byTestId('trigger');
		const content = byTestId('content');
		expect(trigger.tagName).toBe('BUTTON');
		expect(trigger.getAttribute('type')).toBe('button');
		expect(trigger.className).toBe('trigger');
		expect(trigger.id).not.toBe('');
		expect(trigger.dataset.buttonRoot).toBe('true');
		expect(trigger.dataset.tooltipTrigger).toBe('true');
		expect(trigger.dataset.state).toBe('open');
		expect(trigger.getAttribute('aria-describedby')).toBe(`hint ${content.id}`);
		expect(byTestId('state').textContent).toBe('open');
	});

	it('follows the props of the consumer that change, appear and go away', async () => {
		const screen = await render(TooltipAttributesTest);
		const trigger = byTestId('trigger');
		await screen.rerender({ triggerClass: 'other', contentClass: 'other-panel', extra: true });
		const content = byTestId('content');
		expect(trigger.className).toBe('other');
		expect(trigger.dataset.extra).toBe('yes');
		expect(trigger.title).toBe('Extra');
		expect(content.className).toBe('other-panel');
		expect(content.dataset.extra).toBe('yes');
		await screen.rerender({ extra: false });
		expect(trigger.hasAttribute('data-extra')).toBe(false);
		expect(trigger.hasAttribute('title')).toBe(false);
		expect(content.hasAttribute('data-extra')).toBe(false);
	});

	it('keeps the role of the panel over a role that the consumer passes', async () => {
		await render(TooltipAttributesTest);
		const content = byTestId('content');
		expect(content.getAttribute('role')).toBe('tooltip');
		expect(content.className).toBe('panel');
		expect(content.style.position).toBe('fixed');
		expect(Number(content.style.zIndex)).toBeGreaterThan(0);
	});

	it('runs the click handler of the consumer, and disables the button natively', async () => {
		const onTriggerClick = vi.fn();
		const screen = await render(TooltipAttributesTest, { onTriggerClick });
		const trigger = byTestId('trigger') as HTMLButtonElement;
		trigger.click();
		expect(onTriggerClick).toHaveBeenCalledTimes(1);
		await screen.rerender({ disabled: true });
		expect(trigger.disabled).toBe(true);
		expect(trigger.dataset.disabled).toBe('true');
	});
});
