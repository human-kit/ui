import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SwitchControlledTest from './switch-controlled-test.svelte';
import SwitchFormTest from './switch-form-test.svelte';
import SwitchLabelTest from './switch-label-test.svelte';
import SwitchOneWayTest from './switch-one-way-test.svelte';
import SwitchTest from './switch-test.svelte';

describe('Switch.Root', () => {
	it('renders with switch semantics', async () => {
		const screen = await render(SwitchTest);
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('false');
		expect(switchRoot.element()?.getAttribute('data-unchecked')).toBe('true');
	});

	it('supports defaultChecked in uncontrolled mode', async () => {
		const screen = await render(SwitchTest, { defaultChecked: true });
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('true');
		expect(document.querySelector('[data-checked-state]')?.textContent).toBe('true');
	});

	it('toggles from unchecked to checked on native hit-area click', async () => {
		const screen = await render(SwitchTest);
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });
		const input = document.querySelector<HTMLInputElement>('[data-switch-input="true"]');

		input?.click();

		await expect.poll(() => switchRoot.element()?.getAttribute('aria-checked')).toBe('true');
		await expect
			.poll(() => document.querySelector('[data-checked-state]')?.textContent)
			.toBe('true');
	});

	it('calls onCheckedChange when the checked state changes', async () => {
		const checkedChanges: boolean[] = [];
		await render(SwitchTest, {
			onCheckedChange: (checked: boolean) => checkedChanges.push(checked)
		});
		const input = document.querySelector<HTMLInputElement>('[data-switch-input="true"]');

		input?.click();
		input?.click();

		expect(checkedChanges).toEqual([true, false]);
	});

	it('toggles with the Space key', async () => {
		const screen = await render(SwitchTest);
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		switchRoot.element()?.focus();
		await userEvent.keyboard('{Space}');

		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('true');
	});

	it('sets data-pressed while Space is held and toggles on release', async () => {
		const screen = await render(SwitchTest);
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		switchRoot.element()?.focus();
		await userEvent.keyboard('{Space>}');

		expect(switchRoot.element()?.getAttribute('data-pressed')).toBe('true');
		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('false');

		await userEvent.keyboard('{/Space}');

		expect(switchRoot.element()?.getAttribute('data-pressed')).toBeNull();
		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('true');
	});

	it('sets data-pressed while primary pointer is held', async () => {
		const screen = await render(SwitchTest);
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });
		const switchElement = switchRoot.element();
		const thumb = document.querySelector('[data-switch-thumb="true"]');

		switchElement?.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				cancelable: true,
				button: 0,
				buttons: 1
			})
		);

		await expect.poll(() => switchElement?.getAttribute('data-pressed')).toBe('true');
		await expect.poll(() => thumb?.getAttribute('data-pressed')).toBe('true');

		switchElement?.dispatchEvent(
			new PointerEvent('pointerup', {
				bubbles: true,
				cancelable: true,
				button: 0
			})
		);

		await expect.poll(() => switchElement?.getAttribute('data-pressed')).toBeNull();
		await expect.poll(() => thumb?.getAttribute('data-pressed')).toBeNull();
	});

	it('clears data-pressed when the pointer leaves while pressed', async () => {
		const screen = await render(SwitchTest);
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });
		const switchElement = switchRoot.element();

		switchElement?.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				cancelable: true,
				button: 0,
				buttons: 1
			})
		);
		await expect.poll(() => switchElement?.getAttribute('data-pressed')).toBe('true');

		// A pointer that leaves fires `pointerout` before `pointerleave`; the switch reads the
		// first, which Svelte delegates.
		switchElement?.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));

		await expect.poll(() => switchElement?.getAttribute('data-pressed')).toBeNull();
	});

	it('toggles with the Enter key', async () => {
		const screen = await render(SwitchTest);
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		switchRoot.element()?.focus();
		await userEvent.keyboard('{Enter}');

		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('true');
		expect(document.querySelector('[data-checked-state]')?.textContent).toBe('true');
	});

	it('sets data-focus-visible on keyboard interaction', async () => {
		const screen = await render(SwitchTest);
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		switchRoot.element()?.focus();
		await userEvent.keyboard('{Space>}');

		await expect.poll(() => switchRoot.element()?.getAttribute('data-focus-visible')).toBe('true');

		await userEvent.keyboard('{/Space}');
	});

	it('does not toggle when disabled', async () => {
		const screen = await render(SwitchTest, { disabled: true });
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		switchRoot
			.element()
			?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('false');
		expect(switchRoot.element()?.getAttribute('data-disabled')).toBe('true');
	});

	it('does not set data-pressed when disabled', async () => {
		const screen = await render(SwitchTest, { disabled: true });
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		switchRoot.element()?.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				cancelable: true,
				button: 0,
				buttons: 1
			})
		);

		expect(switchRoot.element()?.getAttribute('data-pressed')).toBeNull();
	});

	it('does not toggle when readonly', async () => {
		const screen = await render(SwitchTest, { readonly: true });
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		switchRoot
			.element()
			?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('false');
		expect(switchRoot.element()?.getAttribute('data-readonly')).toBe('true');
	});

	it('syncs the hidden input for forms', async () => {
		await render(SwitchTest, {
			id: 'digest',
			name: 'digest',
			value: 'daily',
			form: 'settings',
			defaultChecked: true,
			required: true
		});
		const input = document.querySelector<HTMLInputElement>('[data-switch-input="true"]');

		expect(input?.id).toBe('digest');
		expect(input?.name).toBe('digest');
		expect(input?.value).toBe('daily');
		expect(input?.getAttribute('form')).toBe('settings');
		expect(input?.checked).toBe(true);
		expect(input?.required).toBe(true);
	});

	it('supports sibling label click through the hidden input id', async () => {
		await render(SwitchLabelTest);

		const input = document.querySelector<HTMLInputElement>('[data-switch-input="true"]');
		const label = document.querySelector<HTMLLabelElement>('label');

		expect(input?.id).toBe('notifications');
		expect(input?.checked).toBe(false);

		label?.click();

		expect(input?.checked).toBe(true);
	});

	it('does not toggle on associated label click when readonly', async () => {
		await render(SwitchLabelTest, { readonly: true });

		const root = document.querySelector('[data-switch-root="true"]');
		const input = document.querySelector<HTMLInputElement>('[data-switch-input="true"]');
		const label = document.querySelector<HTMLLabelElement>('label');

		label?.click();

		expect(root?.getAttribute('aria-checked')).toBe('false');
		expect(input?.checked).toBe(false);
	});

	it('keeps the controlled state when the parent ignores onCheckedChange', async () => {
		const checkedChanges: boolean[] = [];
		const screen = await render(SwitchControlledTest, {
			onCheckedChange: (checked: boolean) => checkedChanges.push(checked)
		});
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });
		const input = document.querySelector<HTMLInputElement>('[data-switch-input="true"]');

		input?.click();

		expect(checkedChanges).toEqual([true]);
		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('false');
		expect(input?.checked).toBe(false);
	});

	it('updates the controlled state when the parent accepts onCheckedChange', async () => {
		const screen = await render(SwitchControlledTest, { acceptChanges: true });
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });
		const input = document.querySelector<HTMLInputElement>('[data-switch-input="true"]');

		input?.click();

		await expect.poll(() => switchRoot.element()?.getAttribute('aria-checked')).toBe('true');
	});

	it('is off when a value without a binding goes back to undefined', async () => {
		const screen = await render(SwitchOneWayTest, { checked: true });
		const root = document.querySelector('[role="switch"]')!;
		expect(root.getAttribute('aria-checked')).toBe('true');
		await screen.rerender({ checked: undefined });
		expect(root.getAttribute('aria-checked')).toBe('false');
	});

	// The component of the fixture binds the switch, and its own parent gives no value: Svelte
	// forgets there what the switch wrote.
	it('keeps its state when the component that binds it gets new props', async () => {
		const screen = await render(SwitchTest, { defaultChecked: true });
		const root = document.querySelector('[role="switch"]')!;
		await screen.rerender({ name: 'other' });
		expect(root.getAttribute('aria-checked')).toBe('true');
	});

	it('restores the default state when the form resets', async () => {
		const screen = await render(SwitchFormTest);
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });
		const input = document.querySelector<HTMLInputElement>('[data-switch-input="true"]');
		const form = document.querySelector('form');

		input?.click();
		await expect.poll(() => switchRoot.element()?.getAttribute('aria-checked')).toBe('true');

		form?.reset();

		await expect.poll(() => switchRoot.element()?.getAttribute('aria-checked')).toBe('false');
		expect(input?.checked).toBe(false);
	});

	it('restores defaultChecked when the form resets', async () => {
		const screen = await render(SwitchFormTest, { defaultChecked: true });
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });
		const input = document.querySelector<HTMLInputElement>('[data-switch-input="true"]');
		const form = document.querySelector('form');

		input?.click();
		await expect.poll(() => switchRoot.element()?.getAttribute('aria-checked')).toBe('false');

		form?.reset();

		await expect.poll(() => switchRoot.element()?.getAttribute('aria-checked')).toBe('true');
		expect(input?.checked).toBe(true);
	});

	it('invokes consumer onkeyup and onblur handlers', async () => {
		let keyups = 0;
		let blurs = 0;
		const screen = await render(SwitchTest, {
			onkeyup: () => keyups++,
			onblur: () => blurs++
		});
		const switchRoot = screen.getByRole('switch', { name: 'Enable notifications' });

		switchRoot.element()?.focus();
		await userEvent.keyboard('{Space}');

		expect(keyups).toBe(1);
		expect(switchRoot.element()?.getAttribute('aria-checked')).toBe('true');

		switchRoot.element()?.blur();

		expect(blurs).toBe(1);
	});
	// The modality can change while the element already holds focus, and no focus event fires
	// there. React Aria and Base UI both bring the ring back on that key press.
	it('shows the focus ring when a key press follows a pointer press', async () => {
		const screen = await render(SwitchTest);
		const element = screen
			.getByRole('switch', { name: 'Enable notifications' })
			.element() as HTMLElement;
		element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		element.focus();
		await expect.poll(() => element.getAttribute('data-focused')).toBe('true');
		expect(element.hasAttribute('data-focus-visible')).toBe(false);
		await userEvent.keyboard('a');
		await expect.poll(() => element.getAttribute('data-focus-visible')).toBe('true');
	});

	it('keeps the hidden input out of the switch element (no nested interactive content)', async () => {
		// axe `nested-interactive`: a focusable input inside an element with a widget role.
		await render(SwitchLabelTest);
		const root = document.querySelector<HTMLElement>('[role="switch"]') as HTMLElement;
		const input = document.querySelector<HTMLInputElement>(
			'[data-switch-input="true"]'
		) as HTMLInputElement;

		expect(root.contains(input)).toBe(false);
		expect(root.previousElementSibling).toBe(input);
		expect(root.querySelector('input, button, select, textarea, [tabindex]')).toBeNull();
		expect(input.tabIndex).toBe(-1);
		expect(input.getAttribute('aria-hidden')).toBe('true');
	});

	it('takes its name from the <label for> of its hidden input', async () => {
		// The label names the input, which is hidden; the switch must carry the name itself.
		const screen = await render(SwitchLabelTest, { ariaLabel: '' });
		const root = screen.getByRole('switch', { name: 'Notifications', exact: true });
		await expect.element(root).toBeInTheDocument();

		const element = root.element() as HTMLElement;
		const label = document.querySelector('label') as HTMLLabelElement;
		expect(label.id).not.toBe('');
		expect(element.getAttribute('aria-labelledby')).toBe(label.id);
	});

	it('keeps an explicit aria-label over the <label for>', async () => {
		await render(SwitchLabelTest);
		const root = document.querySelector<HTMLElement>('[role="switch"]') as HTMLElement;
		expect(root.getAttribute('aria-label')).toBe('Notifications');
		expect(root.hasAttribute('aria-labelledby')).toBe(false);
	});
});
