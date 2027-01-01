import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { tick } from 'svelte';
import PrecedenceTest from './pass-through-precedence-test.svelte';

// Which one wins when a prop is named like an attribute that the part renders itself. The parts
// keep the order that their spread had: a spread after the attributes of the part let the prop
// replace them (ListBox, ListBox.Item, the defaults of ComboBox.Input), a spread before them let
// the part keep its own (Select.Trigger, the state of ComboBox.Input).
describe('pass-through props: precedence', () => {
	function option(screen: Awaited<ReturnType<typeof render>>, id: string) {
		return screen.getByTestId('list').element().querySelector(`[data-item-id="${id}"]`)!;
	}

	it('ListBox.Item: a prop replaces the attribute of the item and keeps it', async () => {
		const screen = await render(PrecedenceTest);
		const apple = option(screen, 'apple');
		const banana = option(screen, 'banana');
		expect(apple.getAttribute('role')).toBe('menuitemradio');
		expect(apple.getAttribute('tabindex')).toBe('-1');
		expect(apple.getAttribute('aria-describedby')).toBe('hint');
		expect(banana.getAttribute('role')).toBe('option');

		// The item sets its tabindex again when it takes the focus: the prop still wins.
		(apple as HTMLElement).click();
		await tick();
		expect(apple.getAttribute('aria-selected')).toBe('true');
		expect(apple.getAttribute('data-focused')).toBe('true');
		expect(apple.getAttribute('tabindex')).toBe('-1');

		// Without the prop, the attribute has the value of the item again.
		await screen.rerender({ overrides: false });
		expect(apple.getAttribute('role')).toBe('option');
		expect(apple.getAttribute('tabindex')).toBe('0');
		expect(apple.getAttribute('aria-describedby')).toBe('hint');
	});

	it('ListBox.Item: a handler in the props runs next to the one of the item', async () => {
		const onItemClick = vi.fn();
		const screen = await render(PrecedenceTest, { onItemClick });
		const apple = option(screen, 'apple') as HTMLElement;
		apple.click();
		await tick();
		expect(onItemClick).toHaveBeenCalledTimes(1);
		expect(apple.getAttribute('aria-selected')).toBe('true');
	});

	it('ListBox: a prop replaces the tabindex of the list, which follows the focus', async () => {
		const screen = await render(PrecedenceTest);
		const list = screen.getByTestId('list').element();
		expect(list.getAttribute('tabindex')).toBe('3');
		await userEvent.click(option(screen, 'banana') as HTMLElement);
		expect(list.getAttribute('data-focus-within')).toBe('true');
		expect(list.getAttribute('tabindex')).toBe('3');
		await screen.rerender({ overrides: false });
		expect(list.getAttribute('tabindex')).toBe('-1');
	});

	it('Select.Trigger: the trigger keeps its own attributes, other props reach it', async () => {
		const screen = await render(PrecedenceTest);
		const trigger = screen.getByTestId('select-trigger').element();
		expect(trigger.getAttribute('role')).toBe('combobox');
		expect(trigger.getAttribute('aria-haspopup')).toBe('listbox');
		expect(trigger.getAttribute('data-state')).toBe('closed');
		expect(trigger.id).not.toBe('custom-trigger');
		expect(trigger.getAttribute('title')).toBe('Pick a fruit');

		await userEvent.click(trigger);
		expect(trigger.getAttribute('data-state')).toBe('open');
		expect(trigger.getAttribute('role')).toBe('combobox');
		expect(trigger.id).not.toBe('custom-trigger');
	});

	it('ComboBox.Input: a prop replaces a default of the input, not its state', async () => {
		const screen = await render(PrecedenceTest);
		const input = screen.getByTestId('combobox-input').element();
		expect(input.getAttribute('autocomplete')).toBe('off');
		expect(input.getAttribute('aria-haspopup')).toBe('dialog');
		expect(input.getAttribute('aria-describedby')).toBe('hint');
		expect(input.getAttribute('tabindex')).toBe('2');
		expect(input.getAttribute('data-input-root')).toBe('true');
		expect(input.getAttribute('role')).toBe('combobox');

		await screen.rerender({ overrides: false });
		expect(input.getAttribute('autocomplete')).toBe('new-password');
		expect(input.getAttribute('aria-haspopup')).toBe('listbox');
		expect(input.hasAttribute('tabindex')).toBe(false);
	});
});
