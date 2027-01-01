import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server, userEvent } from 'vitest/browser';
import ColorPickerTest from '../color-picker/root/color-picker-test.svelte';
import DataGridTest from '../datagrid/checkbox/datagrid-checkbox-test.svelte';
import NumberFieldTest from '../numberfield/number-field-test.svelte';
import PinInputTest from '../pin-input/root/pin-input-test.svelte';
import SearchFieldTest from '../search-field/search-field-test.svelte';
import TableTest from '../table/root/table-test.svelte';
import ToolbarTest from '../toolbar/root/toolbar-test.svelte';
import TreeTest from '../tree/root/tree-test.svelte';

// The keys of an IME composition (`Enter` takes a candidate, the arrows move between candidates,
// `Escape` drops the text) belong to the composition, not to the component around the field.

/** The two ways a browser marks such a key. */
const COMPOSING = [{ isComposing: true }, { keyCode: 229 }];

/** Sends the key of a composition, and gives whether the component took it. */
function compose(target: Element, key: string) {
	return COMPOSING.map((init) => {
		const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
		target.dispatchEvent(event);
		return event.defaultPrevented;
	});
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

async function find<T extends Element = HTMLElement>(selector: string) {
	await expect.poll(() => document.querySelector(selector)).not.toBeNull();
	return document.querySelector<T>(selector)!;
}

describe('keys of an IME composition in a field', () => {
	it('NumberField keeps the value and does not take the key', async () => {
		const onChange = vi.fn();
		await render(NumberFieldTest, { defaultValue: 5, min: 0, max: 10, onChange });
		const input = await find<HTMLInputElement>('input:not([type="hidden"])');
		input.focus();
		for (const key of ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', 'Enter']) {
			expect(compose(input, key), key).toEqual([false, false]);
		}
		await settle();
		expect(input.value).toBe('5');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('ColorPicker.HexField keeps the draft at Enter and Escape', async () => {
		const onChange = vi.fn();
		await render(ColorPickerTest, { defaultValue: '#000000', onChange });
		const input = await find<HTMLInputElement>('[data-testid="hex"]');
		await userEvent.fill(input, '#ff0000');
		onChange.mockClear();
		expect(compose(input, 'Enter')).toEqual([false, false]);
		expect(compose(input, 'Escape')).toEqual([false, false]);
		await settle();
		expect(input.value).toBe('#ff0000');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('PinInput keeps its cells', async () => {
		const onChange = vi.fn();
		await render(PinInputTest, { defaultValue: '12', onChange });
		const cell = await find<HTMLInputElement>('input[data-index="0"], input:not([type="hidden"])');
		cell.focus();
		for (const key of ['Backspace', 'Delete', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
			expect(compose(cell, key), key).toEqual([false, false]);
		}
		await settle();
		expect(document.activeElement).toBe(cell);
		expect(onChange).not.toHaveBeenCalled();
	});

	it('SearchField keeps its text at an Escape that only keyCode 229 marks', async () => {
		await render(SearchFieldTest, { defaultValue: 'berlin' });
		const input = await find<HTMLInputElement>('input[type="search"]');
		input.focus();
		expect(compose(input, 'Escape')).toEqual([false, false]);
		await settle();
		expect(input.value).toBe('berlin');
	});

	it('Toolbar does not move the focus', async () => {
		await render(ToolbarTest);
		const first = await find<HTMLElement>('[role="toolbar"] button');
		first.focus();
		expect(compose(first, 'ArrowRight')).toEqual([false, false]);
		expect(document.activeElement).toBe(first);
	});

	/** A field that a consumer puts in a cell or a row. */
	function fieldIn(container: Element) {
		const input = document.createElement('input');
		container.append(input);
		input.focus();
		return input;
	}

	it('Table does not take the keys of a field in a cell', async () => {
		const onSelectionChange = vi.fn();
		await render(TableTest, { selectionMode: 'multiple', onSelectionChange });
		const input = fieldIn(await find('tbody [role="gridcell"], tbody [role="rowheader"]'));
		for (const key of ['Enter', 'ArrowDown', 'ArrowLeft', 'Home']) {
			expect(compose(input, key), key).toEqual([false, false]);
		}
		expect(document.activeElement).toBe(input);
		expect(onSelectionChange).not.toHaveBeenCalled();
	});

	it('DataGrid does not take the keys of a field in a cell', async () => {
		await render(DataGridTest);
		const cell = await find('[role="row"][aria-selected] [role="gridcell"]:not(:has(button))');
		const input = fieldIn(cell);
		for (const key of ['Enter', 'ArrowDown', 'ArrowLeft', 'Home']) {
			expect(compose(input, key), key).toEqual([false, false]);
		}
		expect(document.activeElement).toBe(input);
		expect(document.querySelector('[aria-selected="true"]')).toBeNull();
	});

	it('Tree does not take the keys of a field in a row', async () => {
		const onSelectionChange = vi.fn();
		await render(TreeTest, { onSelectionChange });
		const input = fieldIn(await find('[role="row"], [role="treeitem"]'));
		for (const key of ['Enter', 'ArrowDown', 'ArrowRight', 'Home']) {
			expect(compose(input, key), key).toEqual([false, false]);
		}
		expect(document.activeElement).toBe(input);
		expect(onSelectionChange).not.toHaveBeenCalled();
	});
});

describe.skipIf(server.browser !== 'chromium')('keys of a real IME composition', () => {
	/** Composes in the field, presses `key`, and gives whether the component took it. */
	async function composeAndPress(input: HTMLInputElement, key: string) {
		const seen: { composing: boolean; taken: boolean }[] = [];
		// On the window: the handlers of the components have run by then.
		const record = (event: KeyboardEvent) =>
			seen.push({ composing: event.isComposing, taken: event.defaultPrevented });
		window.addEventListener('keydown', record);
		const composition = { text: 'ni', selectionStart: 2, selectionEnd: 2 };
		await cdp().send('Input.imeSetComposition', composition as never);
		await userEvent.keyboard(`{${key}}`);
		await settle();
		window.removeEventListener('keydown', record);
		// The key was one of the composition, thus the check is a real one.
		expect(seen.map((event) => event.composing)).toEqual([true]);
		return seen[0].taken;
	}

	it('NumberField does not take ArrowUp', async () => {
		await render(NumberFieldTest, { defaultValue: 5, min: 0, max: 10 });
		const input = await find<HTMLInputElement>('input:not([type="hidden"])');
		input.focus();
		expect(await composeAndPress(input, 'ArrowUp')).toBe(false);
		expect(input.value).not.toContain('6');
	});

	it('Table does not select the row of a field at Enter', async () => {
		const onSelectionChange = vi.fn();
		await render(TableTest, { selectionMode: 'multiple', onSelectionChange });
		const cell = await find('tbody [role="gridcell"], tbody [role="rowheader"]');
		const input = document.createElement('input');
		cell.append(input);
		input.focus();
		expect(await composeAndPress(input, 'Enter')).toBe(false);
		expect(document.activeElement).toBe(input);
		expect(onSelectionChange).not.toHaveBeenCalled();
	});
});
