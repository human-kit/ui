import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CheckboxControlledTest from './checkbox-controlled-test.svelte';
import CheckboxFormTest from './checkbox-form-test.svelte';
import CheckboxLabelTest from './checkbox-label-test.svelte';
import CheckboxSubmitTest from './checkbox-submit-test.svelte';
import CheckboxOneWayTest from './checkbox-one-way-test.svelte';
import CheckboxTest from './checkbox-test.svelte';

describe('Checkbox.Root', () => {
	it('renders with checkbox semantics', async () => {
		const screen = await render(CheckboxTest);
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('false');
		expect(checkbox.element()?.getAttribute('data-unchecked')).toBe('true');
	});

	it('supports defaultChecked in uncontrolled mode', async () => {
		const screen = await render(CheckboxTest, { defaultChecked: true });
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('true');
		expect(document.querySelector('[data-checked-state]')?.textContent).toBe('true');
	});

	it('is unchecked when a value without a binding goes back to undefined', async () => {
		const screen = await render(CheckboxOneWayTest, { checked: true });
		const state = () => document.querySelector('[role="checkbox"]')!.getAttribute('aria-checked');
		expect(state()).toBe('true');
		await screen.rerender({ checked: undefined, indeterminate: true });
		expect(state()).toBe('mixed');
		await screen.rerender({ indeterminate: undefined });
		expect(state()).toBe('false');
	});

	// The component of the fixture binds the checkbox, and its own parent gives no value: Svelte
	// forgets there what the checkbox wrote.
	it('keeps its state when the component that binds it gets new props', async () => {
		const screen = await render(CheckboxTest, { defaultChecked: true });
		await screen.rerender({ name: 'other' });
		const checkbox = document.querySelector('[role="checkbox"]')!;
		expect(checkbox.getAttribute('aria-checked')).toBe('true');
	});

	it('supports defaultIndeterminate in uncontrolled mode', async () => {
		const screen = await render(CheckboxTest, { defaultIndeterminate: true });
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('mixed');
		expect(checkbox.element()?.getAttribute('data-indeterminate')).toBe('true');
		expect(document.querySelector('[data-indeterminate-state]')?.textContent).toBe('true');
	});

	it('toggles from unchecked to checked on native hit-area click', async () => {
		const screen = await render(CheckboxTest);
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
		const input = document.querySelector<HTMLInputElement>('[data-checkbox-input="true"]');

		input?.click();

		await expect.poll(() => checkbox.element()?.getAttribute('aria-checked')).toBe('true');
		await expect
			.poll(() => document.querySelector('[data-checked-state]')?.textContent)
			.toBe('true');
	});

	it('resolves indeterminate to checked on first native hit-area click', async () => {
		const checkedChanges: boolean[] = [];
		const indeterminateChanges: boolean[] = [];
		const screen = await render(CheckboxTest, {
			defaultIndeterminate: true,
			onCheckedChange: (checked: boolean) => checkedChanges.push(checked),
			onIndeterminateChange: (indeterminate: boolean) => indeterminateChanges.push(indeterminate)
		});
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
		const input = document.querySelector<HTMLInputElement>('[data-checkbox-input="true"]');

		input?.click();

		await expect.poll(() => checkbox.element()?.getAttribute('aria-checked')).toBe('true');
		expect(checkedChanges).toEqual([true]);
		expect(indeterminateChanges).toEqual([false]);
	});

	it('toggles with the Space key', async () => {
		const screen = await render(CheckboxTest);
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		checkbox.element()?.focus();
		await userEvent.keyboard('{Space}');

		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('true');
	});

	it('sets data-pressed while Space is held and toggles on release', async () => {
		const screen = await render(CheckboxTest);
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		checkbox.element()?.focus();
		await userEvent.keyboard('{Space>}');

		expect(checkbox.element()?.getAttribute('data-pressed')).toBe('true');
		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('false');

		await userEvent.keyboard('{/Space}');

		expect(checkbox.element()?.getAttribute('data-pressed')).toBeNull();
		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('true');
	});

	// A native checkbox does not toggle on Enter: the key submits the form.
	it('does not toggle with the Enter key, and does not press', async () => {
		const screen = await render(CheckboxTest);
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		checkbox.element()?.focus();
		await userEvent.keyboard('{Enter>}');
		expect(checkbox.element()?.getAttribute('data-pressed')).toBeNull();
		await userEvent.keyboard('{/Enter}');

		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('false');
		expect(document.querySelector('[data-checked-state]')?.textContent).toBe('false');
	});

	it('submits the form on the Enter key, once, and leaves the state as it is', async () => {
		let submitted = 0;
		let prevented: boolean | null = null;
		const screen = await render(CheckboxSubmitTest, {
			onSubmitted: () => (submitted += 1),
			onKeydown: (event) => {
				prevented = event.defaultPrevented;
			}
		});
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		checkbox.element()?.focus();
		await userEvent.keyboard('{Enter}');

		// The form is submitted in a task of its own, after the handlers of the key.
		await expect.poll(() => submitted).toBe(1);
		expect(prevented).toBe(false);
		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('false');

		await userEvent.keyboard(' ');
		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('true');
		expect(submitted).toBe(1);
	});

	it('sets data-pressed while primary pointer is held', async () => {
		const screen = await render(CheckboxTest, { forceMount: true });
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
		const checkboxElement = checkbox.element();
		const indicator = document.querySelector('[data-checkbox-indicator="true"]');

		checkboxElement?.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				cancelable: true,
				button: 0,
				buttons: 1
			})
		);

		await expect.poll(() => checkboxElement?.getAttribute('data-pressed')).toBe('true');
		await expect.poll(() => indicator?.getAttribute('data-pressed')).toBe('true');

		checkboxElement?.dispatchEvent(
			new PointerEvent('pointerup', {
				bubbles: true,
				cancelable: true,
				button: 0
			})
		);

		await expect.poll(() => checkboxElement?.getAttribute('data-pressed')).toBeNull();
		await expect.poll(() => indicator?.getAttribute('data-pressed')).toBeNull();
	});

	it('clears data-pressed when the pointer leaves while pressed', async () => {
		const screen = await render(CheckboxTest);
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
		const checkboxElement = checkbox.element();

		checkboxElement?.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				cancelable: true,
				button: 0,
				buttons: 1
			})
		);
		await expect.poll(() => checkboxElement?.getAttribute('data-pressed')).toBe('true');

		// A pointer that leaves fires `pointerout` before `pointerleave`; the checkbox reads the
		// first, which Svelte delegates.
		checkboxElement?.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }));

		await expect.poll(() => checkboxElement?.getAttribute('data-pressed')).toBeNull();
	});

	it('sets data-focus-visible on keyboard interaction', async () => {
		const screen = await render(CheckboxTest);
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		checkbox.element()?.focus();
		await userEvent.keyboard('{Space>}');

		await expect.poll(() => checkbox.element()?.getAttribute('data-focus-visible')).toBe('true');

		await userEvent.keyboard('{/Space}');
	});

	it('does not toggle when disabled', async () => {
		const screen = await render(CheckboxTest, { disabled: true });
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		checkbox.element()?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('false');
		expect(checkbox.element()?.getAttribute('data-disabled')).toBe('true');
	});

	it('does not set data-pressed when disabled', async () => {
		const screen = await render(CheckboxTest, { disabled: true });
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		checkbox.element()?.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				cancelable: true,
				button: 0,
				buttons: 1
			})
		);

		expect(checkbox.element()?.getAttribute('data-pressed')).toBeNull();
	});

	it('does not toggle when readonly', async () => {
		const screen = await render(CheckboxTest, { readonly: true });
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		checkbox.element()?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('false');
		expect(checkbox.element()?.getAttribute('data-readonly')).toBe('true');
	});

	it('supports sibling label click through the hidden input id', async () => {
		await render(CheckboxLabelTest);

		const input = document.querySelector<HTMLInputElement>('[data-checkbox-input="true"]');
		const label = document.querySelector<HTMLLabelElement>('label');

		expect(input?.id).toBe('notifications');
		expect(input?.checked).toBe(false);

		label?.click();

		expect(input?.checked).toBe(true);
	});

	it('does not toggle on associated label click when readonly', async () => {
		await render(CheckboxLabelTest, { readonly: true });

		const root = document.querySelector('[data-checkbox-root="true"]');
		const input = document.querySelector<HTMLInputElement>('[data-checkbox-input="true"]');
		const label = document.querySelector<HTMLLabelElement>('label');

		label?.click();

		expect(root?.getAttribute('aria-checked')).toBe('false');
		expect(input?.checked).toBe(false);
	});

	it('keeps the controlled state when the parent ignores onCheckedChange', async () => {
		const checkedChanges: boolean[] = [];
		const screen = await render(CheckboxControlledTest, {
			onCheckedChange: (checked: boolean) => checkedChanges.push(checked)
		});
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
		const input = document.querySelector<HTMLInputElement>('[data-checkbox-input="true"]');

		input?.click();

		expect(checkedChanges).toEqual([true]);
		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('false');
		expect(input?.checked).toBe(false);
	});

	it('updates the controlled state when the parent accepts onCheckedChange', async () => {
		const screen = await render(CheckboxControlledTest, { acceptChanges: true });
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
		const input = document.querySelector<HTMLInputElement>('[data-checkbox-input="true"]');

		input?.click();

		await expect.poll(() => checkbox.element()?.getAttribute('aria-checked')).toBe('true');
	});

	it('restores the default state when the form resets', async () => {
		const screen = await render(CheckboxFormTest);
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
		const input = document.querySelector<HTMLInputElement>('[data-checkbox-input="true"]');
		const form = document.querySelector('form');

		input?.click();
		await expect.poll(() => checkbox.element()?.getAttribute('aria-checked')).toBe('true');

		form?.reset();

		await expect.poll(() => checkbox.element()?.getAttribute('aria-checked')).toBe('false');
		expect(input?.checked).toBe(false);
	});

	it('restores defaultChecked when the form resets', async () => {
		const screen = await render(CheckboxFormTest, { defaultChecked: true });
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
		const input = document.querySelector<HTMLInputElement>('[data-checkbox-input="true"]');
		const form = document.querySelector('form');

		input?.click();
		await expect.poll(() => checkbox.element()?.getAttribute('aria-checked')).toBe('false');

		form?.reset();

		await expect.poll(() => checkbox.element()?.getAttribute('aria-checked')).toBe('true');
		expect(input?.checked).toBe(true);
	});

	it('forwards the form prop to the hidden input', async () => {
		await render(CheckboxFormTest, { form: 'settings' });
		const input = document.querySelector<HTMLInputElement>('[data-checkbox-input="true"]');

		expect(input?.getAttribute('form')).toBe('settings');
	});

	it('invokes consumer onkeyup and onblur handlers', async () => {
		let keyups = 0;
		let blurs = 0;
		const screen = await render(CheckboxTest, {
			onkeyup: () => keyups++,
			onblur: () => blurs++
		});
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });

		checkbox.element()?.focus();
		await userEvent.keyboard('{Space}');

		expect(keyups).toBe(1);
		expect(checkbox.element()?.getAttribute('aria-checked')).toBe('true');

		checkbox.element()?.blur();

		expect(blurs).toBe(1);
	});
	// The modality can change while the element already holds focus, and no focus event fires
	// there. React Aria and Base UI both bring the ring back on that key press.
	it('shows the focus ring when a key press follows a pointer press', async () => {
		const screen = await render(CheckboxTest);
		const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
		const element = checkbox.element() as HTMLElement;

		// Dispatched rather than driven through `userEvent`: the element has no size without the
		// stylesheet, and the point here is the modality, not the hit area.
		element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		element.focus();

		await expect.poll(() => element.getAttribute('data-focused')).toBe('true');
		expect(element.hasAttribute('data-focus-visible')).toBe(false);

		// A key the checkbox does not handle: the ring must come from the modality change alone.
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => element.getAttribute('data-focus-visible')).toBe('true');

		// And it goes back off when the pointer takes over again.
		element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		await expect.poll(() => element.hasAttribute('data-focus-visible')).toBe(false);
	});

	it('keeps the hidden input out of the checkbox element (no nested interactive content)', async () => {
		// axe `nested-interactive`: a focusable input inside an element with a widget role.
		await render(CheckboxLabelTest);
		const root = document.querySelector<HTMLElement>('[role="checkbox"]') as HTMLElement;
		const input = document.querySelector<HTMLInputElement>(
			'[data-checkbox-input="true"]'
		) as HTMLInputElement;

		expect(root.contains(input)).toBe(false);
		expect(root.previousElementSibling).toBe(input);
		expect(root.querySelector('input, button, select, textarea, [tabindex]')).toBeNull();
		expect(input.tabIndex).toBe(-1);
		expect(input.getAttribute('aria-hidden')).toBe('true');
	});

	it('takes its name from the <label for> of its hidden input', async () => {
		// The label names the input, which is hidden; the checkbox must carry the name itself.
		const screen = await render(CheckboxLabelTest, { ariaLabel: '' });
		const root = screen.getByRole('checkbox', { name: 'Enable notifications', exact: true });
		await expect.element(root).toBeInTheDocument();

		const element = root.element() as HTMLElement;
		const label = document.querySelector('label') as HTMLLabelElement;
		expect(label.id).not.toBe('');
		expect(element.getAttribute('aria-labelledby')).toBe(label.id);
	});

	it('keeps an explicit aria-label over the <label for>', async () => {
		await render(CheckboxLabelTest);
		const root = document.querySelector<HTMLElement>('[role="checkbox"]') as HTMLElement;
		expect(root.getAttribute('aria-label')).toBe('Notifications');
		expect(root.hasAttribute('aria-labelledby')).toBe(false);
	});
});
