import { mount, tick, unmount } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import FieldControlsTest from '../root/field-controls-test.svelte';
import FieldTest from '../root/field-test.svelte';

const element = (id: string) => page.getByTestId(id).element() as HTMLElement;
const input = () => element('input') as HTMLInputElement;

describe('Field.Label', () => {
	it('gives the label to the first control, and an id to each one', async () => {
		await render(FieldTest, { second: true });
		await tick();
		expect(element('second').id).not.toBe(input().id);
		await userEvent.click(element('label'));
		expect(document.activeElement).toBe(input());
	});

	it('gives the label to a control that replaces the first one', async () => {
		const screen = await render(FieldTest, {});
		await screen.rerender({ swap: true });
		await tick();
		expect((element('label') as HTMLLabelElement).htmlFor).toBe(element('swapped').id);
	});

	it('points at a native control with `for`', async () => {
		await render(FieldControlsTest, { control: 'Input' });
		expect((element('label') as HTMLLabelElement).control?.id).toBe('control');
	});

	it('points at the control in a shadow root', async () => {
		const host = document.body.appendChild(document.createElement('div'));
		const root = host.attachShadow({ mode: 'open' });
		const app = mount(FieldControlsTest, { target: root, props: { control: 'Checkbox' } });
		await tick();
		const label = root.querySelector('label')!;
		expect(label.control?.id).toBe('control');
		await userEvent.click(label);
		expect(root.querySelector('[role="checkbox"]')!.getAttribute('aria-checked')).toBe('true');
		await unmount(app);
		host.remove();
	});

	it('has no `for` in front of a set, and still moves the focus to it', async () => {
		await render(FieldControlsTest, { control: 'RadioGroup' });
		await tick();
		expect(element('label').hasAttribute('for')).toBe(false);
		expect(document.getElementById('control')?.getAttribute('role')).toBe('radiogroup');
		await userEvent.click(element('label'));
		expect(document.activeElement?.getAttribute('role')).toBe('radio');
	});
});
