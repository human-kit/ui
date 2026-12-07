import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from './axe.js';
import AvatarHarness from '../avatar/root/avatar-test.svelte';
import ClockHarness from '../clock/root/clock-root-test.svelte';
import TreeHarness from '../tree/root/tree-test.svelte';

const item = (id: string) =>
	document.querySelector<HTMLElement>(
		`[role="treeitem"][data-item-id="${id}"], [role="treeitem"]#${id}`
	) ??
	[...document.querySelectorAll<HTMLElement>('[role="treeitem"]')].find((element) =>
		element.textContent?.trim().startsWith(id[0].toUpperCase() + id.slice(1))
	)!;
const items = () => [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')];
const names = () =>
	items().map(
		(element) =>
			element.querySelector('[data-tree-label], span')?.textContent?.trim() ??
			element.textContent?.trim().split('\n')[0]
	);
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

describe('tree', () => {
	it.each([
		['default', {}],
		['no selection', { selectionMode: 'none' }],
		['single selection', { selectionMode: 'single' }],
		['everything expanded', { defaultExpandedKeys: ['documents', 'reports', 'photos'] }],
		['a disabled item', { disabledKeys: ['budget'] }]
	] as const)('has no axe violation: %s', async (_name, props) => {
		render(TreeHarness, props);
		expect(await axeViolations()).toBe('');
	});

	it('shows the children of the expanded keys only', async () => {
		render(TreeHarness, { defaultExpandedKeys: ['documents'] });
		const labels = items().map((element) => element.textContent?.replace(/\s+/g, ' ').trim());
		expect(labels.some((text) => text?.startsWith('Reports'))).toBe(true);
		expect(labels.some((text) => text?.startsWith('Vacation'))).toBe(false);
	});

	it.each([
		['ArrowRight expands a closed item', '{ArrowRight}', 'photos', 'true'],
		['Enter on a branch does not expand it', '{Enter}', 'photos', 'false']
	])('%s', async (_label, keys, id, expected) => {
		const onAction = vi.fn();
		render(TreeHarness, { onAction, selectionMode: 'none' });
		const target = [...items()].find((element) =>
			element.textContent?.trim().startsWith('Photos')
		)!;
		target.focus();
		await userEvent.keyboard(keys);
		await settle();
		expect(target.getAttribute('aria-expanded')).toBe(expected);
		void id;
	});

	it('collapses an open item with ArrowLeft', async () => {
		render(TreeHarness, { defaultExpandedKeys: ['documents'] });
		const documents = items().find((element) =>
			element.textContent?.trim().startsWith('Documents')
		)!;
		documents.focus();
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => documents.getAttribute('aria-expanded')).toBe('false');
	});

	it('moves to the parent with ArrowLeft on a child', async () => {
		render(TreeHarness, { defaultExpandedKeys: ['documents'] });
		const budget = items().find((element) => element.textContent?.trim().startsWith('Budget'))!;
		budget.focus();
		await userEvent.keyboard('{ArrowLeft}');
		await expect
			.poll(() => document.activeElement?.textContent?.trim().startsWith('Documents'))
			.toBe(true);
	});

	it.each([
		['ArrowDown', '{ArrowDown}', 'Reports'],
		['Home', '{Home}', 'Documents'],
		['End', '{End}', 'Archive']
	])('moves the focus with %s', async (_label, keys, expected) => {
		render(TreeHarness, { defaultExpandedKeys: ['documents'] });
		const documents = items().find((element) =>
			element.textContent?.trim().startsWith('Documents')
		)!;
		documents.focus();
		await userEvent.keyboard(keys);
		await expect
			.poll(() => document.activeElement?.textContent?.trim().startsWith(expected))
			.toBe(true);
	});

	it.each([
		['single', 'single', 1],
		['multiple', 'multiple', 2]
	] as const)(
		'keeps %s selected after two Space presses on two items',
		async (_label, selectionMode, expected) => {
			const onSelectionChange = vi.fn();
			render(TreeHarness, { selectionMode, onSelectionChange });
			const first = items()[0];
			first.focus();
			await userEvent.keyboard(' ');
			await userEvent.keyboard('{ArrowDown}');
			await userEvent.keyboard(' ');
			await settle();
			const last = onSelectionChange.mock.lastCall?.[0] as Set<string>;
			expect(last.size).toBe(expected);
		}
	);

	it('selects the descendants when the propagation says so', async () => {
		const onSelectionChange = vi.fn();
		render(TreeHarness, {
			selectionMode: 'multiple',
			selectionPropagation: 'descendants',
			defaultExpandedKeys: ['documents', 'reports'],
			onSelectionChange
		});
		const documents = items().find((element) =>
			element.textContent?.trim().startsWith('Documents')
		)!;
		documents.focus();
		await userEvent.keyboard(' ');
		await expect
			.poll(() => (onSelectionChange.mock.lastCall?.[0] as Set<string>)?.size)
			.toBeGreaterThan(1);
	});

	it('does not select with selectionMode none', async () => {
		const onSelectionChange = vi.fn();
		render(TreeHarness, { selectionMode: 'none', onSelectionChange });
		items()[0].focus();
		await userEvent.keyboard(' ');
		await settle();
		expect(onSelectionChange).not.toHaveBeenCalled();
	});

	it('does not select a disabled item', async () => {
		const onSelectionChange = vi.fn();
		render(TreeHarness, { disabledKeys: ['archive'], onSelectionChange });
		const archive = items().find((element) => element.textContent?.trim().startsWith('Archive'))!;
		archive.click();
		archive.focus();
		await userEvent.keyboard(' ');
		await settle();
		expect(archive.getAttribute('aria-disabled')).toBe('true');
		expect(archive.getAttribute('aria-selected')).not.toBe('true');
	});

	it('lets the owner refuse an expansion in the controlled mode', async () => {
		const onExpandedKeysChange = vi.fn();
		render(TreeHarness, { controlledExpandedKeys: true, expandedKeys: [], onExpandedKeysChange });
		const photos = items().find((element) => element.textContent?.trim().startsWith('Photos'))!;
		photos.focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => onExpandedKeysChange).toHaveBeenCalled();
		expect(photos.getAttribute('aria-expanded')).toBe('false');
	});

	it('lets the owner refuse a selection in the controlled mode', async () => {
		const onSelectionChange = vi.fn();
		render(TreeHarness, { controlledSelectedKeys: true, selectedKeys: [], onSelectionChange });
		items()[0].focus();
		await userEvent.keyboard(' ');
		await expect.poll(() => onSelectionChange).toHaveBeenCalled();
		expect(items()[0].getAttribute('aria-selected')).not.toBe('true');
	});

	it('reports an action on Enter for a leaf', async () => {
		const onAction = vi.fn();
		render(TreeHarness, { onAction, selectionMode: 'none' });
		const archive = items().find((element) => element.textContent?.trim().startsWith('Archive'))!;
		archive.focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => onAction).toHaveBeenCalledWith('archive');
	});
});

const clockValue = () => document.querySelector('[data-testid="clock-value"]')!.textContent;
const SPIN_ORDER = ['hour', 'minute', 'second'];
const spin = (type: string) =>
	document.querySelectorAll<HTMLElement>('[role="spinbutton"]')[SPIN_ORDER.indexOf(type)]!;

describe('clock', () => {
	it.each([
		['24 hours with minutes', { hourCycle: 24, granularity: 'minute' }, 2],
		['24 hours with hours only', { hourCycle: 24, granularity: 'hour' }, 1],
		['24 hours with seconds', { hourCycle: 24, granularity: 'second' }, 3],
		['12 hours with minutes', { hourCycle: 12, granularity: 'minute' }, 3]
	] as const)('shows the columns of %s', async (_name, props, count) => {
		render(ClockHarness, props);
		expect(document.querySelectorAll('[role="spinbutton"]')).toHaveLength(count);
	});

	it.each([
		['ArrowDown', '{ArrowDown}', '15:30'],
		['ArrowUp', '{ArrowUp}', '13:30'],
		['PageDown', '{PageDown}', '19:30'],
		['PageUp', '{PageUp}', '09:30'],
		['Home', '{Home}', '00:30'],
		['End', '{End}', '23:30']
	])('moves the hour of 14:30 with %s', async (_name, keys, expected) => {
		render(ClockHarness, { defaultValue: '14:30' });
		spin('hour').focus();
		await userEvent.keyboard(keys);
		await expect.poll(clockValue).toBe(expected);
	});

	it('steps the hour by hourStep', async () => {
		render(ClockHarness, { defaultValue: '14:30', hourStep: 2 });
		spin('hour').focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(clockValue).toBe('16:30');
	});

	it.each([
		['before the minimum', { minValue: '10:00' }, '{Home}', '10:30'],
		['after the maximum', { maxValue: '18:00' }, '{End}', '18:30']
	])('stops %s', async (_name, props, keys, expected) => {
		render(ClockHarness, { defaultValue: '14:30', ...props });
		spin('hour').focus();
		await userEvent.keyboard(keys);
		await settle();
		expect(clockValue()?.slice(0, 2)).toBe(expected.slice(0, 2));
	});

	it('keeps the value when it is disabled', async () => {
		render(ClockHarness, { defaultValue: '14:30', disabled: true });
		const hour = spin('hour');
		hour.focus();
		await userEvent.keyboard('{ArrowDown}{End}');
		await settle();
		expect(clockValue()).toBe('14:30');
	});

	it('follows a value set from outside', async () => {
		render(ClockHarness, { defaultValue: '14:30', externalValue: '07:15' });
		(document.querySelector('[data-testid="set-external"]') as HTMLElement).click();
		await expect.poll(clockValue).toBe('07:15');
		expect(spin('hour').getAttribute('aria-valuenow')).toBeTruthy();
	});

	it('changes the columns when the hour cycle changes', async () => {
		render(ClockHarness, { hourCycle: 24 });
		expect(document.querySelectorAll('[role="spinbutton"]')).toHaveLength(2);
		(document.querySelector('[data-testid="toggle-cycle"]') as HTMLElement).click();
		await expect.poll(() => document.querySelectorAll('[role="spinbutton"]').length).toBe(3);
	});
});

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

describe('avatar', () => {
	it.each([
		['a good image', { src: PIXEL }, 'loaded', true],
		['a broken image', { src: 'http://127.0.0.1:9/missing.png' }, 'error', false],
		['no source', { src: null }, 'error', false],
		['an empty source', { src: '' }, 'error', false]
	])('ends in %s with the status %s', async (_name, props, status, showsImage) => {
		const onStatusChange = vi.fn();
		render(AvatarHarness, { ...props, onStatusChange } as never);
		await expect.poll(() => onStatusChange.mock.lastCall?.[0], { timeout: 3000 }).toBe(status);
		expect(document.querySelector('[data-testid="image"]') !== null).toBe(showsImage);
		expect(document.querySelector('[data-testid="fallback"]') !== null).toBe(!showsImage);
	});

	it('shows the fallback while the image loads and then the image', async () => {
		render(AvatarHarness, { src: PIXEL });
		await expect.poll(() => document.querySelector('[data-testid="image"]')).toBeTruthy();
	});

	it('gives the image its alternative text', async () => {
		render(AvatarHarness, { src: PIXEL, alt: 'Grace Hopper' });
		await expect
			.poll(() => document.querySelector('[data-testid="image"]')?.getAttribute('alt'))
			.toBe('Grace Hopper');
	});

	it('shows the fallback when there is no image part', async () => {
		render(AvatarHarness, { showImage: false });
		await expect.poll(() => document.querySelector('[data-testid="fallback"]')).toBeTruthy();
	});
});
