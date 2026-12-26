import type { ComponentProps } from 'svelte';
import { describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { ToastManager } from '../index.js';
import { tap } from '../../test-utils/menubar.js';
import { createFinger, wait } from '../../test-utils/real-input.js';
import ToastOverLayerTest from './toast-over-layer-test.svelte';

type Props = Omit<ComponentProps<typeof ToastOverLayerTest>, 'onManager' | 'onPress'>;
type Surface = Pick<Props, 'container'> & { floating: Props['floating'] | 'none' };

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const settle = () => wait(60);

function isOpen({ container, floating }: Surface) {
	return (
		(container === 'none' || byId('container')?.dataset.state === 'open') &&
		(floating === 'none' || byId('floating-trigger')?.getAttribute('aria-expanded') === 'true')
	);
}

async function open(surface: Surface, props: Partial<Props> = {}) {
	let manager!: ToastManager;
	const pressed: string[] = [];
	await render(ToastOverLayerTest, {
		...(surface as Props),
		...props,
		onManager: (next) => (manager = next),
		onPress: (name) => pressed.push(name)
	});
	for (const id of ['container-trigger', 'inner-trigger', 'floating-trigger']) {
		if (!byId(id)) continue;
		if (id === 'floating-trigger' && surface.floating === 'mention') {
			await userEvent.type(byId(id), '@');
		} else {
			await userEvent.click(byId(id));
		}
		await settle();
	}
	await expect.poll(() => isOpen(surface)).toBe(true);
	return { manager, pressed };
}

async function add(manager: ToastManager) {
	manager.close();
	await settle();
	manager.add({ title: 'Saved', description: 'The file is on the server.' });
	await settle();
}

const press = {
	mouse: (element: HTMLElement) => userEvent.click(element),
	touch: async (element: HTMLElement) => tap(element)
};

/** Whether the point of the middle of the element shows it, and not a layer over it. */
function isPaintedOnTop(element: HTMLElement) {
	const { x, y, width, height } = element.getBoundingClientRect();
	return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
}

const FLOATING = [
	'popover',
	'select',
	'combobox',
	'menu',
	'navigation-menu',
	'datepicker',
	'daterangepicker',
	'timepicker',
	'mention'
] as const;

const SURFACES: Surface[] = [
	...(
		['dialog', 'alertdialog', 'drawer', 'side-drawer', 'nested-dialog', 'modal-popover'] as const
	).map((container) => ({ container, floating: 'none' as const })),
	...FLOATING.map((floating) => ({ container: 'none' as const, floating })),
	...(['popover', 'select', 'combobox', 'navigation-menu'] as const).map((floating) => ({
		container: 'dialog' as const,
		floating
	}))
];

describe('A toast over an open layer', () => {
	describe.each(SURFACES)('$floating in $container', (surface) => {
		it.each(['mouse', 'touch'] as const)(
			'takes the press of the %s, and the layer stays open with its focus',
			async (pointer) => {
				const { manager, pressed } = await open(surface);
				const focused = document.activeElement;

				for (const target of ['body', 'own', 'action', 'close']) {
					await add(manager);
					await press[pointer](byId(target));
					await settle();
					expect(isOpen(surface), target).toBe(true);
					manager.close();
					await settle();
					expect(document.activeElement, target).toBe(focused);
				}

				expect(pressed).toEqual(['own', 'action', 'close']);
			}
		);
	});

	it.skipIf(typeof cdp !== 'function' || !/Chrome/.test(navigator.userAgent))(
		'takes the press of a finger',
		async () => {
			const surface: Surface = { container: 'drawer', floating: 'none' };
			const { manager, pressed } = await open(surface);
			const finger = createFinger();
			for (const target of ['body', 'action']) {
				await add(manager);
				await finger.down(byId(target));
				await finger.up();
				await settle();
				expect(isOpen(surface), target).toBe(true);
			}
			expect(pressed).toEqual(['action']);
		}
	);

	it('closes the layer on a press on the empty area of the viewport', async () => {
		const surface: Surface = { container: 'dialog', floating: 'none' };
		const { manager } = await open(surface);
		await add(manager);
		await userEvent.click(byId('viewport'), { position: { x: 4, y: 4 } });
		await expect.poll(() => isOpen(surface)).toBe(false);
	});

	it.each(['field', 'text'])('gives the focus back after a press on the %s', async (target) => {
		const surface: Surface = { container: 'dialog', floating: 'popover' };
		const { manager } = await open(surface);
		const focused = document.activeElement;
		await add(manager);
		await userEvent.click(byId(target));
		await settle();
		expect(byId('viewport').contains(document.activeElement)).toBe(true);
		expect(isOpen(surface)).toBe(true);
		manager.close();
		await settle();
		expect(document.activeElement).toBe(focused);
	});

	it.each(['popover', 'menu', 'navigation-menu'] as const)(
		'keeps the %s open while F6 visits the toast',
		async (floating) => {
			const surface: Surface = { container: 'none', floating };
			const { manager } = await open(surface);
			const panel = document.activeElement?.closest('[role="menu"]') ?? document.activeElement;
			await add(manager);
			await userEvent.keyboard('{F6}');
			await settle();
			expect(byId('viewport').contains(document.activeElement)).toBe(true);
			expect(isOpen(surface)).toBe(true);
			await userEvent.keyboard('{F6}');
			await settle();
			// The keyboard comes to a menu on its first item.
			expect(panel?.contains(document.activeElement)).toBe(true);
			expect(isOpen(surface)).toBe(true);
		}
	);

	it('closes a panel that opened from the toast on a press on the toast', async () => {
		const { manager } = await open({ container: 'dialog', floating: 'none' });
		await add(manager);
		await userEvent.click(byId('more'));
		await expect.poll(() => byId('more-panel')?.dataset.state).toBe('open');
		expect(isPaintedOnTop(byId('more-panel'))).toBe(true);
		await userEvent.click(byId('body'));
		await expect.poll(() => byId('more-panel')?.dataset.state ?? 'closed').toBe('closed');
		expect(byId('container').dataset.state).toBe('open');
	});

	it('is painted above each dialog, also one that opens after it', async () => {
		let manager!: ToastManager;
		await render(ToastOverLayerTest, {
			...({ container: 'nested-dialog', floating: 'none' } as unknown as Props),
			onManager: (next) => (manager = next),
			onPress: () => {}
		});
		await add(manager);
		expect(isPaintedOnTop(byId('body'))).toBe(true);
		for (const id of ['container-trigger', 'inner-trigger']) {
			await userEvent.click(byId(id));
			await settle();
			expect(isPaintedOnTop(byId('body')), id).toBe(true);
		}
		// The viewport goes with the last toast, and comes back.
		await add(manager);
		expect(isPaintedOnTop(byId('body'))).toBe(true);
		await userEvent.keyboard('{Escape}');
		await settle();
		expect(isPaintedOnTop(byId('body'))).toBe(true);
	});

	it.each([
		['class', { viewportClass: 'under' }],
		['style', { viewportStyle: 'z-index: 5' }]
	])('keeps the z-index of the consumer from a %s', async (_, props) => {
		const { manager } = await open({ container: 'dialog', floating: 'none' }, props);
		await add(manager);
		expect(getComputedStyle(byId('viewport')).zIndex).toBe('5');
		await add(manager);
		expect(getComputedStyle(byId('viewport')).zIndex).toBe('5');
	});
});
