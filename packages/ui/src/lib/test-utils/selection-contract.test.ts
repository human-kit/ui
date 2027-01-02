import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from './axe.js';
import AccordionHarness from '../accordion/root/accordion-test.svelte';
import ListBoxHarness from '../listbox/root/listbox-test.svelte';
import TabsHarness from '../tabs/root/tabs-test.svelte';

function byId(id: string): HTMLElement {
	return document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
}
function text(id: string): string {
	return byId(id).textContent ?? '';
}

describe('tabs', () => {
	it.each([
		['default', {}],
		['vertical', { orientation: 'vertical' }],
		['one tab disabled', { billingDisabled: true }],
		['the whole strip disabled', { disabled: true }],
		['manual activation', { keyboardActivation: 'manual' }]
	] as const)('has no axe violation: %s', async (_name, props) => {
		await render(TabsHarness, { defaultValue: 'overview', ...props });
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['horizontal', 'horizontal', '{ArrowRight}', '{ArrowLeft}'],
		['vertical', 'vertical', '{ArrowDown}', '{ArrowUp}']
	] as const)('moves with the arrow keys when %s', async (_name, orientation, next, previous) => {
		await render(TabsHarness, { defaultValue: 'overview', orientation });
		byId('tab-overview').focus();
		await userEvent.keyboard(next);
		await expect.poll(() => text('change-log')).toContain('billing');
		await userEvent.keyboard(previous);
		await expect.poll(() => text('change-log')).toContain('overview');
	});

	it.each([
		['Home', '{Home}', 'overview'],
		['End', '{End}', 'security']
	])('goes to the first and the last tab with %s', async (_name, keys, expected) => {
		await render(TabsHarness, { defaultValue: 'billing' });
		byId('tab-billing').focus();
		await userEvent.keyboard(keys);
		await expect
			.poll(() => document.activeElement?.getAttribute('data-testid'))
			.toBe(`tab-${expected}`);
	});

	it('skips a disabled tab with the arrow keys', async () => {
		await render(TabsHarness, { defaultValue: 'overview', billingDisabled: true });
		byId('tab-overview').focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect
			.poll(() => document.activeElement?.getAttribute('data-testid'))
			.toBe('tab-security');
	});

	it('does not select a disabled tab with a click', async () => {
		await render(TabsHarness, { defaultValue: 'overview', billingDisabled: true });
		byId('tab-billing').click();
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(byId('tab-overview').getAttribute('aria-selected')).toBe('true');
		expect(byId('tab-billing').getAttribute('aria-selected')).toBe('false');
	});

	it('moves the focus first and selects on Enter with manual activation', async () => {
		await render(TabsHarness, { defaultValue: 'overview', keyboardActivation: 'manual' });
		byId('tab-overview').focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(byId('tab-billing').getAttribute('aria-selected')).toBe('false');
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => byId('tab-billing').getAttribute('aria-selected')).toBe('true');
	});

	it('links each tab to its panel', async () => {
		await render(TabsHarness, { defaultValue: 'billing' });
		const tab = byId('tab-billing');
		const panel = byId('panel-billing');
		expect(tab.getAttribute('aria-controls')).toBe(panel.id);
		expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
		expect(panel.getAttribute('role')).toBe('tabpanel');
	});

	it('keeps the value of the owner when it refuses a change', async () => {
		await render(TabsHarness, { controlled: true, controlledValue: true, value: 'overview' });
		byId('tab-billing').click();
		await expect.poll(() => text('change-log')).toContain('billing');
		expect(byId('tab-billing').getAttribute('aria-selected')).toBe('true');
	});
});

describe('accordion', () => {
	it.each([
		['default', {}],
		['multiple', { selectionMode: 'multiple' }],
		['horizontal', { orientation: 'horizontal' }],
		['one item disabled', { billingDisabled: true }],
		['everything disabled', { disabled: true }],
		['force mounted panel', { securityForceMount: true }]
	] as const)('has no axe violation: %s', async (_name, props) => {
		await render(AccordionHarness, { defaultValue: ['overview'], ...props });
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['single', 'single', ['overview'], 'trigger-billing', ['billing']],
		['multiple', 'multiple', ['overview'], 'trigger-billing', ['overview', 'billing']]
	] as const)('opens in %s mode', async (_name, selectionMode, start, trigger, expected) => {
		await render(AccordionHarness, { selectionMode, defaultValue: [...start] });
		byId(trigger).click();
		await expect.poll(() => text('change-log')).toContain(JSON.stringify(expected));
	});

	it.each([
		['can close the last open item', false, '[]'],
		['cannot close the last open item', true, null]
	])('%s', async (_name, disallowEmptySelection, expected) => {
		await render(AccordionHarness, { defaultValue: ['overview'], disallowEmptySelection });
		byId('trigger-overview').click();
		if (expected) await expect.poll(() => text('change-log')).toContain(expected);
		else {
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(byId('trigger-overview').getAttribute('aria-expanded')).toBe('true');
		}
	});

	it.each([
		['vertical', 'vertical', '{ArrowDown}', '{ArrowUp}'],
		['horizontal', 'horizontal', '{ArrowRight}', '{ArrowLeft}']
	] as const)('moves with the arrow keys when %s', async (_name, orientation, next, previous) => {
		await render(AccordionHarness, { orientation });
		byId('trigger-overview').focus();
		await userEvent.keyboard(next);
		expect(document.activeElement).toBe(byId('trigger-billing'));
		await userEvent.keyboard(previous);
		expect(document.activeElement).toBe(byId('trigger-overview'));
	});

	it.each([
		['wraps when it loops', true, 'trigger-security'],
		['stops at the first when it does not loop', false, 'trigger-overview']
	])('%s', async (_name, loop, expected) => {
		await render(AccordionHarness, { loop });
		byId('trigger-overview').focus();
		await userEvent.keyboard('{ArrowUp}');
		expect(document.activeElement).toBe(byId(expected));
	});

	it.each([
		['Home', '{Home}', 'trigger-overview'],
		['End', '{End}', 'trigger-security']
	])('goes to the end with %s', async (_name, keys, expected) => {
		await render(AccordionHarness, {});
		byId('trigger-billing').focus();
		await userEvent.keyboard(keys);
		expect(document.activeElement).toBe(byId(expected));
	});

	it('does not open a disabled item', async () => {
		await render(AccordionHarness, { billingDisabled: true });
		byId('trigger-billing').click();
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(byId('trigger-billing').getAttribute('aria-expanded')).toBe('false');
	});

	it('keeps the value of the owner when it refuses a change', async () => {
		await render(AccordionHarness, { controlled: true, applyChanges: false, value: ['overview'] });
		byId('trigger-billing').click();
		await expect.poll(() => text('change-log')).toContain('billing');
		expect(byId('trigger-billing').getAttribute('aria-expanded')).toBe('false');
	});

	it('links each trigger to its panel', async () => {
		await render(AccordionHarness, { defaultValue: ['overview'] });
		const trigger = byId('trigger-overview');
		const panel = byId('panel-overview');
		expect(trigger.getAttribute('aria-controls')).toBe(panel.id);
		expect(panel.getAttribute('aria-labelledby')).toBe(trigger.id);
	});
});

describe('listbox', () => {
	const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];

	it.each([
		['single', { selectionMode: 'single' }],
		['multiple', { selectionMode: 'multiple' }],
		['a disabled key', { disabledKeys: ['banana'] }]
	] as const)('has no axe violation: %s', async (_name, props) => {
		await render(ListBoxHarness, props);
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['single', 'single', 1],
		['multiple', 'multiple', 2]
	] as const)('keeps %s selected after two clicks', async (_name, selectionMode, expected) => {
		await render(ListBoxHarness, { selectionMode });
		options()[0].click();
		options()[1].click();
		await expect
			.poll(
				() => options().filter((option) => option.getAttribute('aria-selected') === 'true').length
			)
			.toBe(expected);
	});

	it.each([
		['toggle', 'toggle', 0],
		['replace', 'replace', 1]
	] as const)(
		'%s behavior on a second click of the same item',
		async (_name, selectionBehavior, expected) => {
			await render(ListBoxHarness, { selectionMode: 'multiple', selectionBehavior });
			options()[0].click();
			options()[0].click();
			await expect
				.poll(
					() => options().filter((option) => option.getAttribute('aria-selected') === 'true').length
				)
				.toBe(expected);
		}
	);

	it('does not select a disabled item', async () => {
		await render(ListBoxHarness, { disabledKeys: ['banana'] });
		options()[1].click();
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(options()[1].getAttribute('aria-selected')).not.toBe('true');
		expect(options()[1].getAttribute('aria-disabled')).toBe('true');
	});

	it.each([
		['wraps at the end when it loops', true, 'Apple'],
		['stays on the last item when it does not loop', false, 'Orange']
	])('%s', async (_name, loop, expected) => {
		await render(ListBoxHarness, { loop });
		options()[0].focus();
		await userEvent.keyboard('{End}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Orange');
		await userEvent.keyboard('{ArrowDown}');
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(document.activeElement?.textContent?.trim()).toBe(expected);
	});

	it.each([
		['typeahead on', true, 'Cherry'],
		['typeahead off', false, 'Apple']
	])('moves to a typed letter with %s', async (_name, typeahead, expected) => {
		// A pointer that an earlier test left over the page hovers an option as the list renders
		// under it, and the hover moves the focus. Move the pointer to the corner of the page first.
		await userEvent.hover(document.body, { position: { x: 0, y: 0 } });
		await render(ListBoxHarness, { typeahead });
		options()[0].focus();
		await userEvent.keyboard('c');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe(expected);
	});

	it('exposes the multiselectable state', async () => {
		await render(ListBoxHarness, { selectionMode: 'multiple' });
		expect(page.getByRole('listbox').element().getAttribute('aria-multiselectable')).toBe('true');
	});
});
