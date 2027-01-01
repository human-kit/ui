import { hydrate, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { wait } from '../../test-utils/real-input.js';
import RequiredTest from './checkbox-group-required-test.svelte';

const form = () => document.querySelector('form')!;
const box = (color: string) =>
	document.querySelector<HTMLElement>(`[role="checkbox"][aria-label="${color}"]`)!;
const send = () => form().querySelector('button')!.click();
const valid = () => form().checkValidity();
const required = { required: true, name: 'colors' };

// Firefox keeps its message over the page when the form goes away, and the message would take the
// click of the next test. A key closes it, while the form is still there.
afterEach(() => void dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' })));

describe('a required checkbox group in a form', () => {
	it('refuses a submit until one box is checked, and focuses the first box', async () => {
		const onsubmit = vi.fn();
		await render(RequiredTest, { onsubmit });
		send();
		await expect.poll(() => document.activeElement).toBe(box('red'));
		expect(onsubmit).not.toHaveBeenCalled();
		expect(await axeViolations()).toBe('');
		await userEvent.click(box('green'));
		send();
		expect(onsubmit).toHaveBeenCalledExactlyOnceWith('green');
		await userEvent.click(box('green'));
		expect(valid()).toBe(false);
	});

	it('focuses the first box that is not disabled, and follows a change of it', async () => {
		const { rerender } = await render(RequiredTest, { disabledBoxes: ['red'] });
		send();
		await expect.poll(() => document.activeElement).toBe(box('green'));
		// The user can check nothing: a form that refuses here has no way out.
		await rerender({ disabledBoxes: ['red', 'green', 'blue'] });
		expect(valid()).toBe(true);
		await rerender({ disabledBoxes: ['red', 'green'] });
		expect(valid()).toBe(false);
	});

	it.each([
		['a checked box', { value: ['blue'] }, 'blue'],
		['a disabled group', { more: { ...required, disabled: true } }, ''],
		['a disabled fieldset', { fieldsetDisabled: true }, ''],
		['a readonly group', { more: { ...required, readonly: true } }, ''],
		['no `required`', { more: { name: 'colors' } }, ''],
		['`novalidate`', { novalidate: true }, '']
	])('does not refuse it with %s', async (_name, props, sent) => {
		const onsubmit = vi.fn();
		await render(RequiredTest, { ...props, onsubmit });
		send();
		expect(onsubmit).toHaveBeenCalledExactlyOnceWith(sent);
	});

	it('refuses it with no `name` too', async () => {
		await render(RequiredTest, { more: { required: true } });
		expect(valid()).toBe(false);
	});

	it('refuses the form that its boxes name', async () => {
		const onsubmit = vi.fn();
		await render(RequiredTest, { outside: true, onsubmit });
		send();
		await expect.poll(() => document.activeElement).toBe(box('red'));
		expect(onsubmit).not.toHaveBeenCalled();
		await userEvent.click(box('red'));
		send();
		expect(onsubmit).toHaveBeenCalledExactlyOnceWith('red');
	});

	it.each([
		['no value', [], false],
		['a value', ['red'], true]
	])('goes back to %s at the reset', async (_name, value, first) => {
		await render(RequiredTest, { value });
		expect(valid()).toBe(first);
		await userEvent.click(box('red'));
		expect(valid()).toBe(!first);
		form().reset();
		await wait(20);
		expect(valid()).toBe(first);
	});

	it.each(['value', 'given'])('follows the parent that changes `%s`', async (prop) => {
		const { rerender } = await render(RequiredTest, { [prop]: [] });
		expect(valid()).toBe(false);
		await rerender({ [prop]: ['green'] });
		await tick();
		expect(valid()).toBe(true);
		await rerender({ [prop]: [] });
		await tick();
		expect(valid()).toBe(false);
	});

	it.each([
		['no value', [], false],
		['a value', ['red'], true]
	])(
		'has the same answer in the HTML of the server, with %s',
		{ timeout: 60_000 },
		async (_name, value, first) => {
			const props = { value };
			const target = document.createElement('div');
			target.innerHTML = await commands.renderOnServer(
				'src/lib/checkbox-group/root/checkbox-group-required-test.svelte',
				props
			);
			document.body.append(target);
			expect(valid()).toBe(first);
			const warn = vi.spyOn(console, 'warn');
			const app = hydrate(RequiredTest, { target, props });
			await tick();
			const warnings = warn.mock.calls;
			warn.mockRestore();
			expect(valid()).toBe(first);
			await unmount(app);
			target.remove();
			expect(warnings).toEqual([]);
		}
	);
});
