import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server, userEvent } from 'vitest/browser';
import EscapeChartTest from '../chart/tooltip/escape-test.svelte';
import DialogTest from '../dialog/root/dialog-test.svelte';
import DrawerTest from '../drawer/root/drawer-test.svelte';
import MenuTest from '../menu/root/menu-test.svelte';
import NavigationMenuTest from '../navigation-menu/root/navigation-menu-test.svelte';
import PopoverTest from '../popover/root/popover-test.svelte';
import ToastTest from '../toast/provider/toast-test.svelte';
import TooltipTest from '../tooltip/root/tooltip-test.svelte';

// An `Escape` in an IME composition drops the candidate text: it must not also close the layer
// around the field. One table of the layers that close on `Escape`.

const find = <T extends Element = HTMLElement>(selector: string) =>
	document.querySelector<T>(selector);

async function focused(selector: string) {
	await expect.poll(() => find(selector)).not.toBeNull();
	const element = find<HTMLElement>(selector)!;
	await expect.poll(() => element.contains(document.activeElement)).toBe(true);
}

const LAYERS: { name: string; open: () => Promise<void>; isOpen: () => boolean }[] = [
	{
		name: 'Dialog',
		open: async () => {
			await render(DialogTest, { defaultOpen: true });
			await focused('[role="dialog"]');
		},
		isOpen: () => !!find('[role="dialog"][data-state="open"]')
	},
	{
		name: 'Drawer',
		open: async () => {
			await render(DrawerTest, { defaultOpen: true });
			await focused('[role="dialog"]');
		},
		isOpen: () => !!find('[role="dialog"][data-state="open"]')
	},
	{
		name: 'Popover',
		open: async () => {
			await render(PopoverTest, { defaultOpen: true });
			await focused('[role="dialog"]');
		},
		isOpen: () => !!find('[role="dialog"][data-state="open"]')
	},
	{
		name: 'Menu',
		open: async () => {
			const screen = await render(MenuTest);
			await screen.getByRole('button').first().click();
			await focused('[role="menu"]');
		},
		isOpen: () => !!find('[role="menu"][data-state="open"]')
	},
	{
		name: 'Tooltip',
		open: async () => {
			await render(TooltipTest, { defaultOpen: true });
			await expect.poll(() => find('[data-testid="content"]')).not.toBeNull();
		},
		isOpen: () => find<HTMLElement>('[data-testid="trigger"]')?.dataset.state === 'open'
	},
	{
		name: 'NavigationMenu',
		open: async () => {
			await render(NavigationMenuTest, { defaultValue: 'products' });
			await expect.poll(() => find('input[aria-label="Search"]')).not.toBeNull();
			find<HTMLInputElement>('input[aria-label="Search"]')!.focus();
		},
		isOpen: () => !!find('button[aria-expanded="true"]')
	},
	{
		name: 'Toast',
		open: async () => {
			const screen = await render(ToastTest, { timeout: 0 });
			await screen.getByTestId('add').click();
			await expect.poll(() => find('[data-testid="viewport"] [role="dialog"]')).not.toBeNull();
			find<HTMLElement>('[data-testid="viewport"] [role="dialog"]')!.focus();
		},
		isOpen: () => !!find('[data-testid="viewport"] [role="dialog"]:not([data-ending-style])')
	},
	{
		name: 'Chart.Tooltip',
		open: async () => {
			await render(EscapeChartTest);
			await userEvent.keyboard('{Tab}{ArrowRight}');
			await expect.poll(() => find('[data-tooltip]')).not.toBeNull();
		},
		isOpen: () => !!find('[data-tooltip]')
	}
];

/** The two ways a browser marks a key of a composition. */
const COMPOSING = [{ isComposing: true }, { keyCode: 229 }];

function press(key: string, init: KeyboardEventInit = {}) {
	const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
	(document.activeElement ?? document.body).dispatchEvent(event);
	return event;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

describe.each(LAYERS)('$name and the Escape of an IME composition', (layer) => {
	it('stays open', async () => {
		await layer.open();
		for (const init of COMPOSING) {
			const event = press('Escape', init);
			await settle();
			expect(layer.isOpen(), JSON.stringify(init)).toBe(true);
			expect(event.defaultPrevented).toBe(false);
		}
		press('Escape');
		await expect.poll(() => layer.isOpen()).toBe(false);
	});
});

describe.skipIf(server.browser !== 'chromium')('a real IME composition in a Dialog', () => {
	it('keeps the dialog open at Escape', async () => {
		await render(DialogTest, { defaultOpen: true });
		await focused('[role="dialog"]');
		const input = document.createElement('input');
		find('[role="dialog"]')!.append(input);
		input.focus();
		const seen: boolean[] = [];
		input.addEventListener('keydown', (event) => seen.push(event.isComposing));

		await cdp().send('Input.imeSetComposition', { text: 'ni', selectionStart: 2, selectionEnd: 2 });
		await userEvent.keyboard('{Escape}');
		await settle();

		// The key was one of the composition, thus the check is a real one.
		expect(seen).toEqual([true]);
		expect(find('[role="dialog"][data-state="open"]')).not.toBeNull();
	});
});
