import { beforeEach, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { axeViolations } from '../../test-utils/axe.js';
import ToolbarTest from './toolbar-test.svelte';

const ORDER = [
	'undo',
	'redo',
	'bold',
	'italic',
	'code',
	'menu',
	'select',
	'popover',
	'input',
	'number',
	'link'
];

function get<T extends HTMLElement = HTMLElement>(testId: string): T {
	const element = document.querySelector<T>(`[data-testid="${testId}"]`);
	if (!element) throw new Error(`No element with the test id "${testId}"`);
	return element;
}

/** The test id of the element with the focus. */
const focused = () => (document.activeElement as HTMLElement | null)?.dataset.testid;

/** The test ids of the tab stops of the toolbar. */
const tabStops = () =>
	Array.from(get('toolbar').querySelectorAll<HTMLElement>('button,a,input,[tabindex]'))
		.filter((element) => element.tabIndex >= 0 && !element.matches(':disabled'))
		.map((element) => element.dataset.testid);

async function press(...keys: string[]) {
	for (const key of keys) await userEvent.keyboard(`{${key}}`);
}

describe('Toolbar.Root', () => {
	beforeEach(async () => {
		await userEvent.unhover(document.body);
	});

	it('is a toolbar with a name, an orientation and no axe violation', async () => {
		await render(ToolbarTest);
		const toolbar = get('toolbar');
		expect(toolbar.getAttribute('role')).toBe('toolbar');
		expect(toolbar.getAttribute('aria-label')).toBe('Formatting');
		expect(toolbar.getAttribute('aria-orientation')).toBe('horizontal');
		expect(toolbar.dataset.orientation).toBe('horizontal');
		expect(await axeViolations(toolbar)).toBe('');
	});

	it('has one tab stop, and Tab goes in and out of it', async () => {
		await render(ToolbarTest);
		await expect.poll(tabStops).toEqual(['undo']);
		get('before').focus();
		await userEvent.tab();
		expect(focused()).toBe('undo');
		await userEvent.tab();
		expect(focused()).toBe('after');
		await userEvent.tab({ shift: true });
		expect(focused()).toBe('undo');
		await userEvent.tab({ shift: true });
		expect(focused()).toBe('before');
	});

	it('goes through each control with the arrow keys, in the order of the document', async () => {
		await render(ToolbarTest);
		get('undo').focus();
		for (const testId of ORDER.slice(1)) {
			await press('ArrowRight');
			// A field gets the focus with its text selected: one more press goes past the text.
			if (['number', 'link'].includes(testId) && focused() !== testId) await press('ArrowRight');
			expect(focused()).toBe(testId);
			await expect.poll(tabStops).toEqual([testId]);
		}
		await press('ArrowRight');
		expect(focused()).toBe('undo');
		await press('ArrowLeft');
		expect(focused()).toBe('link');
	});

	it('comes back to the last item with Tab', async () => {
		await render(ToolbarTest);
		get('undo').focus();
		await press('ArrowRight', 'ArrowRight', 'ArrowRight');
		expect(focused()).toBe('italic');
		await userEvent.tab();
		expect(focused()).toBe('after');
		await userEvent.tab({ shift: true });
		expect(focused()).toBe('italic');
	});

	it('goes to the ends with Home and End', async () => {
		await render(ToolbarTest);
		get('code').focus();
		await press('End');
		expect(focused()).toBe('link');
		await press('Home');
		expect(focused()).toBe('undo');
	});

	it('does not open a select or a menu with Home, End and the arrow keys of its axis', async () => {
		await render(ToolbarTest, { orientation: 'vertical' });
		get('menu').focus();
		await press('ArrowDown');
		expect(focused()).toBe('select');
		await press('ArrowDown');
		expect(focused()).toBe('popover');
		await press('ArrowUp', 'End');
		expect(focused()).toBe('link');
		expect(document.querySelector('[role="menu"], [role="listbox"]')).toBeNull();
	});

	it('stops at the ends with loop={false}, and a toggle group at the end does not loop', async () => {
		await render(ToolbarTest, { loop: false });
		get('undo').focus();
		await press('ArrowLeft');
		expect(focused()).toBe('undo');
		get('link').focus();
		await press('ArrowRight');
		expect(focused()).toBe('link');
	});

	it('uses the up and down keys when it is vertical', async () => {
		await render(ToolbarTest, { orientation: 'vertical' });
		expect(get('toolbar').getAttribute('aria-orientation')).toBe('vertical');
		get('undo').focus();
		await press('ArrowRight');
		expect(focused()).toBe('undo');
		for (const testId of ORDER.slice(1)) {
			await press('ArrowDown');
			expect(focused()).toBe(testId);
		}
		await press('ArrowUp');
		expect(focused()).toBe('number');
		// The key moved the focus only: the number field did not get it.
		expect(get<HTMLInputElement>('number').value).toBe('12');
		await press('ArrowUp');
		expect(get<HTMLInputElement>('number').value).toBe('12');
	});

	it('mirrors the arrow keys on a right-to-left page', async () => {
		await render(ToolbarTest, { dir: 'rtl', query: '' });
		get('undo').focus();
		await press('ArrowLeft');
		expect(focused()).toBe('redo');
		await press('ArrowRight', 'ArrowRight');
		expect(focused()).toBe('link');
	});

	it('gives the focus ring of the keyboard to the item', async () => {
		await render(ToolbarTest);
		await userEvent.click(get('undo'));
		expect(get('undo').dataset.focusVisible).toBeUndefined();
		await press('ArrowRight', 'ArrowRight');
		expect(get('bold').dataset.focusVisible).toBe('true');
	});

	it('makes a clicked item the tab stop', async () => {
		await render(ToolbarTest);
		await userEvent.click(get('code'));
		await expect.poll(tabStops).toEqual(['code']);
	});
});

describe('Toolbar: the controls keep their work', () => {
	it('activates buttons and toggles with Enter and Space', async () => {
		const pressed: string[] = [];
		await render(ToolbarTest, { onPress: (name) => pressed.push(name) });
		get('undo').focus();
		await press('Enter');
		await press('ArrowRight', 'Enter');
		expect(pressed).toEqual(['undo', 'redo']);
		await press('ArrowRight', 'Space');
		expect(get('bold').getAttribute('aria-pressed')).toBe('true');
		expect(get('italic').getAttribute('aria-pressed')).toBe('true');
		await expect.poll(tabStops).toEqual(['bold']);
	});

	it('opens a menu with the down key, and the focus comes back to the trigger', async () => {
		await render(ToolbarTest);
		get('menu').focus();
		await press('ArrowDown');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Copy');
		await press('ArrowDown');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Paste');
		await press('Escape');
		await expect.poll(focused).toBe('menu');
		await press('ArrowRight');
		expect(focused()).toBe('select');
	});

	it('changes a select with the keyboard', async () => {
		await render(ToolbarTest);
		get('select').focus();
		await press('ArrowDown');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Sans');
		await press('ArrowDown', 'Enter');
		await expect.poll(() => get('select').textContent).toContain('Serif');
		await expect.poll(focused).toBe('select');
		await expect.poll(tabStops).toEqual(['select']);
	});

	it('opens a popover, and Escape gives the focus back', async () => {
		await render(ToolbarTest);
		get('popover').focus();
		await press('Enter');
		await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull();
		await press('Escape');
		await expect.poll(focused).toBe('popover');
	});

	it('shows the tooltip of an item when the arrow keys reach it', async () => {
		await render(ToolbarTest);
		get('undo').focus();
		await press('ArrowRight');
		await expect
			.poll(() => document.querySelector('[role="tooltip"]')?.textContent)
			.toContain('Repeat the change');
	});

	it('steps a number field with the keys that cross the toolbar', async () => {
		await render(ToolbarTest);
		get('number').focus();
		await press('ArrowUp');
		expect(get<HTMLInputElement>('number').value).toBe('13');
		expect(focused()).toBe('number');
		expect(get('decrement').tabIndex).toBe(-1);
	});
});

describe('Toolbar: text fields', () => {
	it('selects the text of the field that it enters', async () => {
		await render(ToolbarTest);
		get('popover').focus();
		await press('ArrowRight');
		const input = get<HTMLInputElement>('input');
		expect(focused()).toBe('input');
		expect([input.selectionStart, input.selectionEnd]).toEqual([0, 3]);
	});

	it('keeps the caret keys, and gives the focus only at the edges of the text', async () => {
		await render(ToolbarTest);
		const input = get<HTMLInputElement>('input');
		input.focus();
		input.setSelectionRange(1, 1);
		await press('ArrowRight');
		expect([focused(), input.selectionStart]).toEqual(['input', 2]);
		await press('Home');
		expect([focused(), input.selectionStart]).toEqual(['input', 0]);
		await press('End');
		expect([focused(), input.selectionStart]).toEqual(['input', 3]);
		await userEvent.keyboard('d');
		expect(input.value).toBe('abcd');
		await press('ArrowRight');
		expect(focused()).toBe('number');

		input.focus();
		input.setSelectionRange(1, 1);
		await press('ArrowLeft');
		expect([focused(), input.selectionStart]).toEqual(['input', 0]);
		await press('ArrowLeft');
		expect(focused()).toBe('popover');
	});

	it('keeps Shift and the word keys in the field', async () => {
		await render(ToolbarTest);
		const input = get<HTMLInputElement>('input');
		input.focus();
		input.setSelectionRange(3, 3);
		await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
		expect(focused()).toBe('input');
		await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
		expect([input.selectionStart, input.selectionEnd]).toEqual([2, 3]);
		input.setSelectionRange(3, 3);
		await userEvent.keyboard('{Control>}{ArrowRight}{/Control}');
		expect(focused()).toBe('input');
	});

	it('reads the edges in the direction of the text', async () => {
		await render(ToolbarTest, { dir: 'rtl' });
		const input = get<HTMLInputElement>('input');
		input.focus();
		input.setSelectionRange(3, 3);
		await press('ArrowRight');
		expect(focused()).toBe('input');
		input.setSelectionRange(0, 0);
		await press('ArrowRight');
		expect(focused()).toBe('popover');
	});
});

describe('Toolbar: disabled items', () => {
	it('skips a disabled button, and starts at the next one', async () => {
		await render(ToolbarTest, { undoDisabled: true });
		await expect.poll(tabStops).toEqual(['redo']);
		get('redo').focus();
		await press('ArrowLeft');
		expect(focused()).toBe('link');
	});

	it('stops at a disabled button that stays focusable', async () => {
		const pressed: string[] = [];
		await render(ToolbarTest, {
			undoDisabled: true,
			undoFocusable: true,
			onPress: (name) => pressed.push(name)
		});
		get('redo').focus();
		await press('ArrowLeft', 'Enter');
		expect(focused()).toBe('undo');
		expect(pressed).toEqual([]);
	});

	it('moves the tab stop when its item becomes disabled', async () => {
		const screen = await render(ToolbarTest);
		await expect.poll(tabStops).toEqual(['undo']);
		await screen.rerender({ undoDisabled: true });
		await expect.poll(tabStops).toEqual(['redo']);
	});

	it('blocks the items of a disabled group, which stay focusable', async () => {
		const pressed: string[] = [];
		const screen = await render(ToolbarTest, {
			groupDisabled: true,
			onPress: (name) => pressed.push(name)
		});
		const group = get('undo').parentElement!;
		expect(group.getAttribute('aria-disabled')).toBe('true');
		await expect.poll(() => get('undo').getAttribute('aria-disabled')).toBe('true');
		expect(get('bold').getAttribute('aria-disabled')).toBeNull();
		get('undo').focus();
		await press('Enter', 'Space', 'ArrowRight');
		expect(focused()).toBe('redo');
		await userEvent.click(get('undo'), { force: true });
		expect(pressed).toEqual([]);

		await screen.rerender({ groupDisabled: false });
		await expect.poll(() => get('undo').getAttribute('aria-disabled')).toBeNull();
		await userEvent.click(get('undo'));
		expect(pressed).toEqual(['undo']);
	});

	const attributes = (id: string) =>
		['aria-disabled', 'data-disabled'].map((name) => get(id).getAttribute(name));

	it('gives the two disabled attributes to its items, and takes them back', async () => {
		const screen = await render(ToolbarTest, { disabled: true });
		const items = ['undo', 'redo', 'bold', 'code', 'menu', 'select', 'popover', 'input', 'link'];
		for (const id of items) await expect.poll(() => attributes(id)).toEqual(['true', 'true']);
		await screen.rerender({ disabled: false });
		for (const id of items) await expect.poll(() => attributes(id)).toEqual([null, null]);
	});

	it('leaves the attributes to an item that is disabled by itself', async () => {
		const undo = { undoDisabled: true, undoFocusable: true };
		const screen = await render(ToolbarTest, { ...undo, disabled: true });
		await expect.poll(() => attributes('redo')).toEqual(['true', 'true']);
		await screen.rerender({ disabled: false });
		await expect.poll(() => attributes('redo')).toEqual([null, null]);
		expect(attributes('undo')).toEqual(['true', 'true']);
	});

	it('follows an item that changes by itself while the toolbar is disabled', async () => {
		const screen = await render(ToolbarTest, { disabled: true, undoFocusable: true });
		await expect.poll(() => attributes('undo')).toEqual(['true', 'true']);
		await screen.rerender({ undoDisabled: true });
		await screen.rerender({ disabled: false });
		await expect.poll(() => attributes('redo')).toEqual([null, null]);
		expect(attributes('undo')).toEqual(['true', 'true']);

		await screen.rerender({ disabled: true });
		await screen.rerender({ undoDisabled: false });
		await expect.poll(() => attributes('undo')).toEqual(['true', 'true']);
		await screen.rerender({ disabled: false });
		await expect.poll(() => attributes('undo')).toEqual([null, null]);
	});

	it('follows an item that changes in the same step as the toolbar', async () => {
		const screen = await render(ToolbarTest, { disabled: true, undoFocusable: true });
		await expect.poll(() => attributes('undo')).toEqual(['true', 'true']);
		await screen.rerender({ disabled: false, undoDisabled: true });
		await expect.poll(() => attributes('redo')).toEqual([null, null]);
		expect(attributes('undo')).toEqual(['true', 'true']);
	});

	it('keeps the focus on an item when the toolbar becomes disabled, and after a click', async () => {
		const pressed: string[] = [];
		const onPress = (name: string) => pressed.push(name);
		const screen = await render(ToolbarTest, { onPress });
		get('redo').focus();
		await screen.rerender({ disabled: true });
		expect(focused()).toBe('redo');
		await userEvent.click(get('redo'), { force: true });
		expect(focused()).toBe('redo');
		await press('Enter', 'Space');
		expect(pressed).toEqual([]);
		await press('ArrowRight');
		expect(focused()).toBe('bold');
	});

	it('ends the press of an item when the toolbar becomes disabled', async () => {
		const screen = await render(ToolbarTest);
		const undo = get('undo');
		const touch = (type: string, target: EventTarget) =>
			target.dispatchEvent(
				new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', button: 0 })
			);
		touch('pointerdown', undo);
		await expect.poll(() => undo.getAttribute('data-pressed')).toBe('true');
		await screen.rerender({ disabled: true });
		await expect.poll(() => undo.hasAttribute('data-pressed')).toBe(false);
		// The end of the finger does not reach the item, and nothing stays pressed later.
		touch('pointerup', undo);
		await screen.rerender({ disabled: false });
		expect(undo.hasAttribute('data-pressed')).toBe(false);
	});

	it('shows the tooltip of a disabled item on hover and on focus', async () => {
		await render(ToolbarTest, { disabled: true });
		const tooltip = () => document.querySelector('[role="tooltip"]')?.textContent?.trim();
		await expect.poll(() => attributes('redo')).toEqual(['true', 'true']);
		await userEvent.hover(get('redo'), { force: true });
		await expect.poll(tooltip).toBe('Repeat the change');
		await userEvent.unhover(get('redo'), { force: true });
		await expect.poll(tooltip).toBeUndefined();
		get('undo').focus();
		await press('ArrowRight');
		await expect.poll(tooltip).toBe('Repeat the change');
		await press('Escape');
		await expect.poll(tooltip).toBeUndefined();
		expect(focused()).toBe('redo');
	});

	it('blocks every item of a disabled toolbar', async () => {
		await render(ToolbarTest, { disabled: true });
		expect(get('toolbar').getAttribute('aria-disabled')).toBe('true');
		get('bold').focus();
		await press('Space');
		expect(get('bold').getAttribute('aria-pressed')).toBe('false');
		get('select').focus();
		await press('ArrowDown');
		expect(document.querySelector('[role="listbox"]')).toBeNull();
		const input = get<HTMLInputElement>('input');
		input.focus();
		await userEvent.keyboard('x');
		expect(input.value).toBe('abc');
		input.setSelectionRange(3, 3);
		await press('ArrowRight');
		expect(focused()).toBe('number');
	});
});

describe('Toolbar: dynamic items', () => {
	it('takes in an item that comes later, without a second tab stop', async () => {
		const screen = await render(ToolbarTest);
		await screen.rerender({ withExtra: true });
		await expect.poll(() => get('extra').tabIndex).toBe(-1);
		get('undo').focus();
		await press('ArrowRight');
		expect(focused()).toBe('extra');
		await expect.poll(tabStops).toEqual(['extra']);
		await screen.rerender({ withExtra: false });
		await expect.poll(tabStops).toEqual(['redo']);
	});

	it('skips an item that styles hide', async () => {
		await render(ToolbarTest, { hideUndo: true });
		await expect.poll(tabStops).toEqual(['redo']);
		get('link').focus();
		await press('ArrowRight');
		expect(focused()).toBe('redo');
	});

	it('stops to listen when it goes away', async () => {
		const screen = await render(ToolbarTest);
		const toolbar = get('toolbar');
		const undo = get('undo');
		screen.unmount();
		document.body.append(toolbar);
		undo.setAttribute('tabindex', '7');
		await new Promise((resolve) => setTimeout(resolve, 30));
		expect(undo.getAttribute('tabindex')).toBe('7');
		toolbar.remove();
	});
});
