import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { resetTooltipGroup } from './tooltip-group.js';
import TooltipRemovedTest from './tooltip-removed-test.svelte';

const content = () => document.querySelector('[data-testid="removed-content"]');
const trigger = () => [...document.querySelectorAll('button')].find((b) => b !== before());
const before = () => document.querySelector('button')!;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const OPENERS = {
	hover: () => userEvent.hover(trigger()!),
	focus: async () => {
		before().focus();
		await userEvent.tab();
	}
};
const BOTH = ['hover', 'focus'] as const;

describe('Tooltip whose trigger leaves the page', () => {
	const errors: string[] = [];
	const onError = (event: ErrorEvent) => {
		errors.push(event.message);
		event.preventDefault();
	};
	let changes: boolean[] = [];
	const onOpenChange = (open: boolean) => changes.push(open);

	beforeEach(() => {
		resetTooltipGroup();
		changes = [];
		errors.length = 0;
		window.addEventListener('error', onError);
		// Svelte warns, and does not throw, for a read of what is gone.
		vi.spyOn(console, 'warn').mockImplementation((...args) => {
			if (String(args[0]).includes('derived_inert')) errors.push('derived_inert');
		});
	});
	afterEach(async () => {
		window.removeEventListener('error', onError);
		vi.restoreAllMocks();
		await userEvent.unhover(document.body);
	});

	async function open(how: keyof typeof OPENERS, props = {}) {
		const screen = await render(TooltipRemovedTest, { props: { onOpenChange, ...props } });
		await expect.poll(trigger).toBeDefined();
		await OPENERS[how]();
		await expect.poll(content).not.toBeNull();
		return screen;
	}

	it.each(BOTH)('closes one time when none takes its place (%s)', async (how) => {
		const screen = await open(how);

		await screen.rerender({ trigger: 'none' });

		await expect.poll(content).toBeNull();
		expect(changes).toEqual([true, false]);
		expect(errors).toEqual([]);
	});

	it.each(BOTH)('closes for an element of triggerRef too (%s)', async (how) => {
		const screen = await open(how, { external: true });

		await screen.rerender({ trigger: 'none' });

		await expect.poll(content).toBeNull();
		expect(changes).toEqual([true, false]);
		expect(errors).toEqual([]);
	});

	it.each([
		['hover', false],
		['focus', false],
		['focus', true]
	] as const)('only asks, one time, with controlledOpen (%s, triggerRef %s)', async (...args) => {
		const [how, external] = args;
		const screen = await render(TooltipRemovedTest, {
			props: { onOpenChange, open: true, controlledOpen: true, external }
		});
		await expect.poll(content).not.toBeNull();
		await expect.poll(trigger).toBeDefined();
		await OPENERS[how]();

		await screen.rerender({ trigger: 'none' });
		await wait(50);

		expect(changes).toEqual([false]);
		expect(content()).not.toBeNull();
		expect(errors).toEqual([]);
	});

	it.each([
		['hover', false],
		['focus', false],
		['focus', true]
	] as const)(
		'stays open when another trigger takes its place (%s, triggerRef %s)',
		async (...args) => {
			const [how, external] = args;
			const screen = await open(how, { external });
			const first = trigger()!;

			await screen.rerender({ trigger: 'second' });
			await wait(50);

			expect(trigger()).not.toBe(first);
			expect(content()).not.toBeNull();
			expect(trigger()!.getAttribute('aria-describedby')).toBe(content()!.id);
			expect(changes).toEqual([true]);

			// The tooltip is now the one of the new trigger.
			await userEvent.keyboard('{Escape}');
			await expect.poll(content).toBeNull();
			await userEvent.unhover(document.body);
			await userEvent.hover(trigger()!);
			await expect.poll(content).not.toBeNull();
			expect(errors).toEqual([]);
		}
	);

	it('stays open when a script takes the focus away and gives it back at once', async () => {
		await open('focus');

		trigger()!.blur();
		trigger()!.focus();
		await wait(50);

		expect(content()).not.toBeNull();
	});

	it('does not open for a trigger that left while the delay ran', async () => {
		const screen = await render(TooltipRemovedTest, { props: { onOpenChange, delay: 150 } });
		await userEvent.hover(trigger()!);

		await screen.rerender({ trigger: 'none' });
		await wait(250);

		expect(content()).toBeNull();
		expect(changes).toEqual([]);
	});

	it.each(BOTH)('sends nothing more when the whole tooltip goes (%s)', async (how) => {
		const screen = await open(how);

		await screen.rerender({ mounted: false });
		await wait(50);

		expect(content()).toBeNull();
		expect(changes).toEqual([true]);
		expect(errors).toEqual([]);
	});

	it('leaves a tooltip that never had a trigger as it is', async () => {
		await render(TooltipRemovedTest, {
			props: { onOpenChange, trigger: 'none', defaultOpen: true }
		});

		await wait(50);

		expect(content()).not.toBeNull();
		expect(changes).toEqual([]);
	});
});
