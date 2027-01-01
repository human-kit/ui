import { flushSync, hydrate, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands, page, userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import type { CommandItem } from '../types.js';
import CommandTest, { ITEMS } from './command-test.svelte';
import CommandFromDialogTest from './command-from-dialog-test.svelte';

const input = () => document.querySelector<HTMLInputElement>('[data-command-input]')!;
const rows = () => Array.from(document.querySelectorAll<HTMLElement>('[data-command-item]'));
const labels = () => rows().map((row) => row.querySelector('b')?.textContent);
const active = () => document.getElementById(input().getAttribute('aria-activedescendant') ?? '');
const activeLabel = () => active()?.querySelector('b')?.textContent;
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const type = async (text: string) => {
	await userEvent.fill(input(), text);
	await tick();
};
const hotkey = (key = 'k', options: KeyboardEventInit = { ctrlKey: true }) => {
	const event = new KeyboardEvent('keydown', {
		key,
		bubbles: true,
		cancelable: true,
		...options
	});
	(document.activeElement ?? document.body).dispatchEvent(event);
	flushSync();
	return event;
};

afterEach(() => {
	vi.restoreAllMocks();
	history.replaceState(null, '', location.pathname + location.search);
});

describe('Command', () => {
	it('is a combobox with groups that have a name', async () => {
		await render(CommandTest);
		const list = document.querySelector('[role="listbox"]')!;
		expect(input().getAttribute('role')).toBe('combobox');
		expect(input().getAttribute('aria-controls')).toBe(list.id);
		expect(input().getAttribute('aria-expanded')).toBe('true');
		const names = Array.from(list.querySelectorAll('[role="group"]')).map((group) =>
			document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent?.trim()
		);
		expect(names).toEqual(['Files', 'Settings']);
		expect(activeLabel()).toBe('New file');
		expect(await axeViolations(document.body)).toBe('');
		await type('zzz');
		expect(await axeViolations(document.body)).toBe('');
	});

	it('puts the best match first, and searches keywords, descriptions and first letters', async () => {
		await render(CommandTest);
		await type('file');
		expect(labels()).toEqual(['New file', 'Open file', 'Profile']);
		await type('pro');
		expect(labels()).toEqual(['Profile']);
		await type('brow');
		expect(labels()).toEqual(['Open file']);
		await type('photo');
		expect(labels()).toEqual(['Profile']);
		await type('of');
		expect(labels()[0]).toBe('Open file');
		await type('file open');
		expect(labels()).toEqual(['Open file']);
		await type('settings');
		expect(labels()).toEqual(['Change theme', 'Locked', 'Profile']);
	});

	it('takes a filter, and shows the items as they are with null', async () => {
		const view = await render(CommandTest, {
			filter: (item: CommandItem, query: string) => item.id === query
		});
		await type('open');
		expect(labels()).toEqual(['Open file']);
		await view.rerender({ filter: null });
		expect(labels()).toHaveLength(5);
	});

	it('moves with the arrows over the disabled rows, and around the ends', async () => {
		await render(CommandTest);
		input().focus();
		await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
		expect(activeLabel()).toBe('Profile');
		expect(active()?.getAttribute('aria-selected')).toBe('true');
		expect(active()?.hasAttribute('data-focus-visible')).toBe(true);
		await userEvent.keyboard('{ArrowDown}');
		expect(activeLabel()).toBe('New file');
		await userEvent.keyboard('{ArrowUp}');
		expect(activeLabel()).toBe('Profile');
		await userEvent.keyboard('{PageUp}');
		expect(activeLabel()).toBe('New file');
		expect(document.activeElement).toBe(input());
	});

	it('stays at the ends without loop', async () => {
		await render(CommandTest, { loop: false });
		input().focus();
		await userEvent.keyboard('{ArrowUp}');
		expect(activeLabel()).toBe('New file');
	});

	it('runs the active row with Enter, and a row with a click', async () => {
		const onAction = vi.fn();
		const own = vi.fn();
		await render(CommandTest, {
			onAction,
			items: [{ id: 1, label: 'One', onAction: own }, ...ITEMS]
		});
		input().focus();
		await userEvent.keyboard('{Enter}');
		expect(own).toHaveBeenCalledOnce();
		await userEvent.click(rows()[2]);
		expect(onAction.mock.calls.map(([item]) => item.id)).toEqual([1, 'open']);
		expect(document.activeElement).toBe(input());
		rows()[4].click();
		expect(onAction).toHaveBeenCalledTimes(2);
	});

	it('makes the row of a touch the active one', async () => {
		await render(CommandTest);
		expect(activeLabel()).toBe('New file');
		// A click with no move of the pointer before it.
		rows()[1].click();
		await vi.waitFor(() => expect(activeLabel()).toBe('Open file'));
		rows()[3].click();
		await tick();
		expect(activeLabel()).toBe('Open file');
	});

	it('runs a row once for an Enter that the user holds', async () => {
		const onAction = vi.fn();
		await render(CommandTest, { onAction });
		input().focus();
		await userEvent.keyboard('{Enter>3/}');
		expect(onAction).toHaveBeenCalledOnce();
	});

	it('leaves the arrows with a modifier to the text field', async () => {
		await render(CommandTest);
		for (const modifier of ['shiftKey', 'ctrlKey', 'metaKey', 'altKey']) {
			for (const key of ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp']) {
				const event = new KeyboardEvent('keydown', {
					key,
					[modifier]: true,
					bubbles: true,
					cancelable: true
				});
				input().dispatchEvent(event);
				expect(event.defaultPrevented, `${modifier} ${key}`).toBe(false);
			}
		}
		flushSync();
		expect(activeLabel()).toBe('New file');
	});

	it('does nothing with the keys of an input method', async () => {
		const onAction = vi.fn();
		await render(CommandTest, { onAction });
		input().dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })
		);
		expect(onAction).not.toHaveBeenCalled();
	});

	it('follows a link with Enter', async () => {
		const onAction = vi.fn();
		await render(CommandTest, { onAction });
		await type('profile');
		expect(rows()[0].tagName).toBe('A');
		await userEvent.keyboard('{Enter}');
		expect(location.hash).toBe('#profile');
		expect(onAction).toHaveBeenCalledOnce();
	});

	it('shows the press on a row, and leaves the long press of a link to the browser', async () => {
		await render(CommandTest);
		const touch = (type: string, target: EventTarget) =>
			target.dispatchEvent(
				new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', button: 0 })
			);
		const [row, , , locked, link] = rows();
		for (const element of [row, link]) {
			touch('pointerdown', element);
			expect(element.dataset.pressed).toBe('true');
			expect(element.hasAttribute('data-touch-press')).toBe(element === row);
			// The browser takes the finger for a scroll of the list.
			touch('pointercancel', window);
			expect(element.dataset.pressed).toBeUndefined();
		}
		touch('pointerdown', locked);
		expect(locked.dataset.pressed).toBeUndefined();
		touch('pointerup', window);
	});

	it('does not move the active row when the list scrolls under a pointer that is still', async () => {
		await render(CommandTest);
		const move = (movementY: number) =>
			rows()[1].dispatchEvent(
				new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', movementY })
			);
		move(0);
		await tick();
		expect(activeLabel()).toBe('New file');
		move(3);
		await tick();
		expect(activeLabel()).toBe('Open file');
		expect(active()?.hasAttribute('data-focus-visible')).toBe(false);
	});

	describe('pages', () => {
		it('opens a page, and goes back to the same query and row', async () => {
			await render(CommandTest);
			await type('settings');
			await userEvent.keyboard('{ArrowDown}{ArrowUp}{Enter}');
			expect(labels()).toEqual(['Light', 'Dark']);
			expect(input().value).toBe('');
			expect(input().getAttribute('aria-label')).toBe('Change theme');
			await userEvent.keyboard('{Backspace}');
			expect(input().value).toBe('settings');
			expect(activeLabel()).toBe('Change theme');
		});

		it('does not leave the page with a Backspace that the user holds', async () => {
			await render(CommandTest);
			await userEvent.click(rows()[2]);
			await type('da');
			input().focus();
			await userEvent.keyboard('{Backspace>4/}');
			expect(input().value).toBe('');
			expect(labels()).toEqual(['Light', 'Dark']);
			await userEvent.keyboard('{Backspace}');
			expect(labels()).toHaveLength(5);
		});

		// A phone closes its keyboard when the field loses the focus, and opens it again after.
		it('does not take the focus from the field during a press on Back', async () => {
			await render(CommandTest);
			await userEvent.click(rows()[2]);
			input().focus();
			const blur = vi.fn();
			input().addEventListener('blur', blur);
			await userEvent.click(page.getByRole('button', { name: 'Back' }));
			expect(labels()).toHaveLength(5);
			expect(blur).not.toHaveBeenCalled();
		});

		it('goes back by touch, and keeps the focus in the search field', async () => {
			await render(CommandTest);
			expect(page.getByRole('button', { name: 'Back' }).elements()).toHaveLength(0);
			await userEvent.click(rows()[2]);
			await userEvent.click(page.getByRole('button', { name: 'Back' }));
			expect(labels()).toHaveLength(5);
			expect(document.activeElement).toBe(input());
		});
	});

	describe('the reset of a form', () => {
		const inForm = async (props: Record<string, unknown>) => {
			const form = document.createElement('form');
			document.body.append(form);
			await render(CommandTest, { target: form, props });
			return form;
		};

		it('puts back the first query and the first page', async () => {
			const onQueryChange = vi.fn();
			const form = await inForm({ query: 'settings', onQueryChange });
			await userEvent.click(input());
			await userEvent.keyboard('{Enter}');
			await type('dark');
			expect(labels()).toEqual(['Dark']);
			form.reset();
			expect(input().value).toBe('settings');
			await tick();
			expect(labels()).toEqual(['Change theme', 'Locked', 'Profile']);
			expect(activeLabel()).toBe('Change theme');
			expect(onQueryChange).toHaveBeenLastCalledWith('settings');
			await wait(20);
			expect(input().value).toBe('settings');
			form.remove();
		});

		it('keeps the results from the server when the query is the first one', async () => {
			const load = vi.fn(async () => [{ id: 'a', label: 'a' }]);
			const form = await inForm({ items: [], load, loadDelay: 0 });
			await vi.waitFor(() => expect(labels()).toEqual(['a']));
			form.reset();
			await wait(30);
			expect(labels()).toEqual(['a']);
			expect(input().getAttribute('aria-busy')).toBeNull();
			expect(load).toHaveBeenCalledTimes(1);
			form.remove();
		});
	});

	describe('load', () => {
		type Call = {
			query: string;
			signal: AbortSignal;
			answer: (ids: string[]) => void;
			fail: () => void;
		};
		function server() {
			const calls: Call[] = [];
			const load = vi.fn(
				(query: string, { signal }: { signal: AbortSignal }) =>
					new Promise<CommandItem[]>((resolve, reject) =>
						calls.push({
							query,
							signal,
							answer: (ids) => resolve(ids.map((id) => ({ id, label: id }))),
							fail: () => reject(new Error('offline'))
						})
					)
			);
			return { calls, load };
		}

		it('drops the answer of an old query, and keeps the rows until the new ones come', async () => {
			const { calls, load } = server();
			await render(CommandTest, { items: [], load, loadDelay: 0 });
			await vi.waitFor(() => expect(calls).toHaveLength(1));
			await expect.element(page.getByText('Loading…')).toBeVisible();
			expect(input().getAttribute('aria-busy')).toBe('true');
			calls[0].answer(['first']);
			await vi.waitFor(() => expect(labels()).toEqual(['first']));
			await type('a');
			await vi.waitFor(() => expect(calls).toHaveLength(2));
			await type('ab');
			await vi.waitFor(() => expect(calls).toHaveLength(3));
			expect(calls[1].signal.aborted).toBe(true);
			expect(labels()).toEqual(['first']);
			calls[2].answer(['ab']);
			calls[1].answer(['a']);
			await vi.waitFor(() => expect(labels()).toEqual(['ab']));
			await wait(20);
			expect(labels()).toEqual(['ab']);
		});

		it('does not show that there are no results before the first answer', async () => {
			const { calls, load } = server();
			const sub = { id: 'cities', label: 'Cities', load } satisfies CommandItem;
			await render(CommandTest, { items: [sub], load });
			const empty = () => document.querySelector('[data-command-empty]');
			let seen = 0;
			const observer = new MutationObserver(() => (seen += empty() ? 1 : 0));
			observer.observe(document.body, { childList: true, subtree: true });
			await vi.waitFor(() => expect(calls).toHaveLength(1));
			calls[0].answer([]);
			await vi.waitFor(() => expect(labels()).toEqual(['Cities']));
			await userEvent.click(rows()[0]);
			await vi.waitFor(() => expect(calls).toHaveLength(2));
			await expect.element(page.getByText('Loading…')).toBeVisible();
			expect(seen).toBe(0);
			calls[1].answer([]);
			await vi.waitFor(() => expect(empty()).not.toBeNull());
			expect(document.querySelector('[data-command-loading]')).toBeNull();
			observer.disconnect();
		});

		it('waits for a pause in the text', async () => {
			const { calls, load } = server();
			await render(CommandTest, { items: [], load, loadDelay: 300 });
			await vi.waitFor(() => expect(calls).toHaveLength(1));
			await type('a');
			await type('ab');
			await type('abc');
			await vi.waitFor(() => expect(calls).toHaveLength(2));
			expect(calls[1].query).toBe('abc');
		});

		it('shows an error, and tries again', async () => {
			const { calls, load } = server();
			await render(CommandTest, { items: [], load });
			await vi.waitFor(() => expect(calls).toHaveLength(1));
			calls[0].fail();
			await expect.element(page.getByRole('button', { name: 'Retry' })).toBeVisible();
			expect(document.querySelector('[data-command-empty]')).toBeNull();
			await userEvent.click(page.getByRole('button', { name: 'Retry' }));
			await vi.waitFor(() => expect(calls).toHaveLength(2));
			expect(document.activeElement).toBe(input());
			calls[1].answer([]);
			await vi.waitFor(() =>
				expect(document.querySelector('[data-command-empty]')?.textContent?.trim()).toBe(
					'No results available'
				)
			);
		});

		const choices = () =>
			document.querySelectorAll('[aria-selected="true"], [data-focused], [data-focus-visible]');
		const noChoice = () => {
			expect(input().getAttribute('aria-activedescendant')).toBeNull();
			expect(choices()).toHaveLength(0);
		};

		/** A menu that shows the answer to the first query. */
		async function answered(props: Record<string, unknown> = {}) {
			const { calls, load } = server();
			const onAction = vi.fn();
			await render(CommandTest, { items: [], load, loadDelay: 0, onAction, ...props });
			await vi.waitFor(() => expect(calls).toHaveLength(1));
			calls[0].answer(['Accra', 'Amsterdam']);
			await vi.waitFor(() => expect(rows().length).toBeGreaterThan(0));
			input().focus();
			return { calls, onAction };
		}
		const ran = (onAction: ReturnType<typeof vi.fn>) =>
			onAction.mock.calls.map(([item]) => item.id);

		it('runs no row of an older query with Enter, and the first new one after the answer', async () => {
			const { calls, onAction } = await answered({ loadDelay: 200 });
			await type('lon');
			// Before the pause in the text is over, and then while the server works.
			for (const count of [1, 2]) {
				await vi.waitFor(() => expect(calls).toHaveLength(count));
				expect(labels()).toEqual(['Accra', 'Amsterdam']);
				noChoice();
				await userEvent.keyboard('{Enter}');
				expect(ran(onAction)).toEqual([]);
			}
			calls[1].answer(['London', 'Londrina']);
			await vi.waitFor(() => expect(activeLabel()).toBe('London'));
			expect(active()?.getAttribute('aria-selected')).toBe('true');
			expect(active()?.hasAttribute('data-focus-visible')).toBe(true);
			expect(ran(onAction)).toEqual([]);
			await userEvent.keyboard('{Enter}');
			expect(ran(onAction)).toEqual(['London']);
		});

		it('runs no new row with an Enter that is held while the answer comes', async () => {
			const { calls, onAction } = await answered();
			await type('lon');
			await userEvent.keyboard('{Enter>}');
			await vi.waitFor(() => expect(calls).toHaveLength(2));
			calls[1].answer(['London']);
			await vi.waitFor(() => expect(activeLabel()).toBe('London'));
			// The repeat of the key that is still down. The form around the field must not take it.
			const repeat = new KeyboardEvent('keydown', {
				key: 'Enter',
				repeat: true,
				bubbles: true,
				cancelable: true
			});
			expect(input().dispatchEvent(repeat)).toBe(false);
			expect(ran(onAction)).toEqual([]);
			await userEvent.keyboard('{/Enter}{Enter}');
			expect(ran(onAction)).toEqual(['London']);
		});

		it('runs no old row with an Enter in the same task as the text', async () => {
			const { onAction } = await answered();
			input().value = 'lon';
			input().dispatchEvent(new Event('input', { bubbles: true }));
			input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
			expect(ran(onAction)).toEqual([]);
		});

		it('keeps Enter from the form around it while the answer is on its way', async () => {
			const form = document.createElement('form');
			const onsubmit = vi.fn((event: Event) => event.preventDefault());
			form.addEventListener('submit', onsubmit);
			document.body.append(form);
			const { calls, load } = server();
			await render(CommandTest, { target: form, props: { items: [], load, loadDelay: 0 } });
			await vi.waitFor(() => expect(calls).toHaveLength(1));
			input().focus();
			// With no rows yet, and then with the old ones.
			await userEvent.keyboard('{Enter}');
			calls[0].answer(['Accra']);
			await vi.waitFor(() => expect(labels()).toEqual(['Accra']));
			await type('lon');
			await userEvent.keyboard('{Enter}');
			expect(onsubmit).not.toHaveBeenCalled();
			form.remove();
		});

		it('keeps the arrows and the pointer off the old rows', async () => {
			const { calls, onAction } = await answered();
			await type('a');
			await vi.waitFor(() => expect(calls).toHaveLength(2));
			await userEvent.keyboard('{ArrowDown}{ArrowUp}{PageDown}');
			rows()[1].dispatchEvent(
				new PointerEvent('pointermove', { movementX: 1, pointerType: 'mouse', bubbles: true })
			);
			await tick();
			noChoice();
			calls[1].answer(['Athens', 'Amsterdam']);
			await vi.waitFor(() => expect(activeLabel()).toBe('Athens'));
			expect(ran(onAction)).toEqual([]);
		});

		it('runs an old row with a click, as the user sees it', async () => {
			const { onAction } = await answered();
			await type('lon');
			await userEvent.click(rows()[1]);
			expect(ran(onAction)).toEqual(['Amsterdam']);
		});

		it('keeps your own items active, as they agree with the query', async () => {
			const { calls, onAction } = await answered({
				items: [{ id: 'own', label: 'London office' }]
			});
			expect(activeLabel()).toBe('London office');
			await type('lon');
			await vi.waitFor(() => expect(calls).toHaveLength(2));
			expect(labels()).toEqual(['London office', 'Accra', 'Amsterdam']);
			await userEvent.keyboard('{ArrowDown}');
			expect(activeLabel()).toBe('London office');
			await userEvent.keyboard('{Enter}');
			expect(ran(onAction)).toEqual(['own']);
		});

		it('has no active row while `loading` is true', async () => {
			const onAction = vi.fn();
			const items = [{ id: 'Accra', label: 'Accra' }];
			const view = await render(CommandTest, { items, filter: null, onAction });
			input().focus();
			await view.rerender({ loading: true });
			noChoice();
			await userEvent.keyboard('{ArrowDown}{Enter}');
			expect(ran(onAction)).toEqual([]);
			await view.rerender({ loading: false, items: [{ id: 'London', label: 'London' }] });
			expect(activeLabel()).toBe('London');
			await userEvent.keyboard('{Enter}');
			expect(ran(onAction)).toEqual(['London']);
		});

		it('runs nothing after an empty answer or an error', async () => {
			const { calls, onAction } = await answered();
			await type('x');
			await vi.waitFor(() => expect(calls).toHaveLength(2));
			calls[1].answer([]);
			await vi.waitFor(() => expect(document.querySelector('[data-command-empty]')).not.toBeNull());
			await userEvent.keyboard('{Enter}');
			await type('xy');
			await vi.waitFor(() => expect(calls).toHaveLength(3));
			await userEvent.keyboard('{Enter}');
			calls[2].fail();
			await expect.element(page.getByRole('button', { name: 'Retry' })).toBeVisible();
			noChoice();
			await userEvent.keyboard('{Enter}');
			expect(ran(onAction)).toEqual([]);
		});
	});

	it('announces the number of results after a pause, in the locale', async () => {
		await render(CommandTest, { locale: 'es' });
		await type('file');
		await vi.waitFor(
			() =>
				expect(document.querySelector('[data-live-announcer]')?.textContent).toBe(
					'3 resultados disponibles'
				),
			2000
		);
	});

	describe('in a dialog', () => {
		const trigger = () => page.getByRole('button', { name: 'Open menu' });

		it('gives the focus to the search field, and back to the trigger', async () => {
			await render(CommandTest, { inDialog: true, hotkey: 'Mod+K' });
			const button = trigger().element();
			expect(button.getAttribute('aria-keyshortcuts')).toMatch(/^(Control|Meta)\+K$/);
			await userEvent.click(trigger());
			await tick();
			expect(document.activeElement).toBe(input());
			expect(dialog()?.getAttribute('aria-label')).toBe('Command menu');
			expect(await axeViolations(document.body)).toBe('');
			await userEvent.keyboard('{Escape}');
			await vi.waitFor(() => expect(dialog()).toBeNull());
			expect(document.activeElement).toBe(button);
		});

		it('keeps the focus in the field on Tab, with a link as the last row', async () => {
			await render(CommandTest, { inDialog: true, open: true });
			await frame();
			expect(rows().at(-1)?.tagName).toBe('A');
			for (const shift of [false, true]) {
				await userEvent.tab({ shift });
				expect(document.activeElement).toBe(input());
			}
		});

		it('has the focus before the next frame, for the keyboard of a phone', async () => {
			await render(CommandTest, { inDialog: true });
			trigger()
				.element()
				.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			await tick();
			await Promise.resolve();
			expect(document.activeElement).toBe(input());
		});

		it.each([true, false])(
			'returns the focus to the place it had before the hotkey (trigger: %s)',
			async (withTrigger) => {
				await render(CommandTest, { inDialog: true, hotkey: 'Mod+K', trigger: withTrigger });
				const before = page.getByLabelText('Before').element() as HTMLElement;
				before.focus();
				expect(hotkey().defaultPrevented).toBe(true);
				await frame();
				expect(document.activeElement).toBe(input());
				hotkey();
				await vi.waitFor(() => expect(dialog()).toBeNull());
				await frame();
				expect(document.activeElement).toBe(before);
			}
		);

		// The focus was on nothing, and goes to the trigger, which the user scrolled away from.
		it('does not scroll to the trigger after the hotkey and Escape', async () => {
			const view = await render(CommandTest, { inDialog: true, hotkey: 'Mod+K' });
			const pane = view.container;
			pane.style.cssText = 'height: 300px; overflow: auto';
			pane.appendChild(document.createElement('div')).style.height = '5000px';
			pane.scrollTop = 3000;
			hotkey();
			await frame();
			await userEvent.keyboard('{Escape}');
			await vi.waitFor(() => expect(dialog()).toBeNull());
			await frame();
			expect(document.activeElement).toBe(trigger().element());
			expect(pane.scrollTop).toBeCloseTo(3000, 0);
		});

		it('closes with a Dialog.Close in the panel, and gives the focus back', async () => {
			await render(CommandTest, { inDialog: true, close: true });
			const button = trigger().element();
			await userEvent.click(trigger());
			await type('theme');
			await userEvent.click(page.getByRole('button', { name: 'Close' }));
			await vi.waitFor(() => expect(dialog()).toBeNull());
			expect(document.activeElement).toBe(button);
			await userEvent.click(trigger());
			expect(input().value).toBe('');
		});

		// The panel takes its height from this value: it must follow the keyboard, not a zoom.
		it('gives the height that the keyboard leaves free, also with a pinch zoom', async () => {
			const viewport = Object.assign(new EventTarget(), { height: 800, scale: 1 });
			vi.spyOn(window, 'visualViewport', 'get').mockReturnValue(viewport as VisualViewport);
			await render(CommandTest, { inDialog: true, open: true });
			await frame();
			const height = () => dialog()!.style.getPropertyValue('--command-viewport-height');
			const resize = (next: number, scale: number) => {
				Object.assign(viewport, { height: next, scale });
				viewport.dispatchEvent(new Event('resize'));
				flushSync();
				return height();
			};
			expect(height()).toBe('800px');
			// A zoom, then the keyboard, then the two of them.
			expect(resize(400, 2)).toBe('800px');
			expect(resize(500, 1)).toBe('500px');
			expect(resize(250, 2)).toBe('500px');
			// A page with no size for phones can be smaller than its layout.
			expect(resize(2000, 0.4)).toBe('2000px');
		});

		it('closes with one Escape, and starts again when it opens', async () => {
			await render(CommandTest, { inDialog: true, open: true });
			await frame();
			await type('theme');
			await userEvent.keyboard('{Enter}');
			await type('dark');
			await userEvent.keyboard('{Escape}');
			await vi.waitFor(() => expect(dialog()).toBeNull());
			await userEvent.click(trigger());
			expect(input().value).toBe('');
			expect(labels()).toHaveLength(5);
		});

		it('clears, goes back and then closes with escape="clear"', async () => {
			await render(CommandTest, { inDialog: true, open: true, escape: 'clear' });
			await frame();
			await type('theme');
			await userEvent.keyboard('{Enter}');
			await type('dark');
			await userEvent.keyboard('{Escape}');
			expect(labels()).toEqual(['Light', 'Dark']);
			await userEvent.keyboard('{Escape}');
			expect(input().value).toBe('theme');
			await userEvent.keyboard('{Escape}{Escape}');
			await vi.waitFor(() => expect(dialog()).toBeNull());
		});

		it('makes one step for each press of Escape with escape="clear", also when held', async () => {
			await render(CommandTest, { inDialog: true, open: true, escape: 'clear' });
			await frame();
			await type('theme');
			await userEvent.keyboard('{Enter}');
			await type('dark');
			const hold = async () => {
				await userEvent.keyboard('{Escape>4/}');
				expect(dialog()?.getAttribute('data-state')).toBe('open');
				return [input().value, labels().length];
			};
			// The text, then the page, then the text of the first page.
			expect(await hold()).toEqual(['', 2]);
			expect(await hold()).toEqual(['theme', 1]);
			expect(await hold()).toEqual(['', 5]);
			await userEvent.keyboard('{Escape}');
			await vi.waitFor(() => expect(dialog()).toBeNull());
		});

		it('closes before the action, and stays open with keepOpen', async () => {
			const states: (string | null | undefined)[] = [];
			await render(CommandTest, {
				inDialog: true,
				open: true,
				items: [
					{ id: 1, label: 'Stay', keepOpen: true },
					{ id: 2, label: 'Go' }
				],
				onAction: () => {
					flushSync();
					states.push(dialog()?.getAttribute('data-state'));
				}
			});
			await frame();
			await userEvent.keyboard('{Enter}');
			await userEvent.keyboard('{ArrowDown}{Enter}');
			await vi.waitFor(() => expect(dialog()).toBeNull());
			expect(states[0]).toBe('open');
			expect(states[1]).not.toBe('open');
		});

		it.each([true, false])(
			'takes the focus while another dialog goes away, and gives it back to the page (before it: %s)',
			async (before) => {
				await render(CommandFromDialogTest, { before });
				const start = page.getByRole('button', { name: 'Start' });
				await userEvent.click(start);
				await frame();
				await userEvent.click(page.getByRole('button', { name: 'Search instead' }));
				await frame();
				await frame();
				expect(document.activeElement).toBe(input());
				await wait(250);
				expect(document.activeElement).toBe(input());
				await userEvent.keyboard('{Escape}');
				await vi.waitFor(() => expect(document.activeElement).toBe(start.element()));
			}
		);

		it('has the focus again when it opens while it goes away', async () => {
			await render(CommandFromDialogTest);
			hotkey();
			await frame();
			await type('open');
			await userEvent.keyboard('{Escape}');
			expect(dialog()?.hasAttribute('data-exiting')).toBe(true);
			hotkey();
			await frame();
			expect(document.activeElement).toBe(input());
			expect(input().value).toBe('');
			await wait(250);
			expect(document.activeElement).toBe(input());
		});

		it('gives the focus to a dialog that an action opens, and then back to the page', async () => {
			await render(CommandFromDialogTest);
			const start = page.getByRole('button', { name: 'Start' }).element() as HTMLElement;
			start.focus();
			hotkey();
			await frame();
			await userEvent.keyboard('{Enter}');
			const button = page.getByRole('button', { name: 'Search instead' });
			await vi.waitFor(() => expect(document.activeElement).toBe(button.element()));
			await wait(250);
			expect(document.activeElement).toBe(button.element());
			await userEvent.keyboard('{Escape}');
			await vi.waitFor(() => expect(document.activeElement).toBe(start));
		});
	});

	describe('shortcuts', () => {
		it('runs a command while the menu is closed', async () => {
			const onAction = vi.fn();
			await render(CommandTest, { inDialog: true, registerShortcuts: true, onAction });
			expect(hotkey('Y', { ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(true);
			expect(onAction.mock.calls[0][0].id).toBe('new');
			expect(hotkey('y', { ctrlKey: true }).defaultPrevented).toBe(false);
			expect(onAction).toHaveBeenCalledOnce();
		});

		// A browser that ends the composition before the key says it only with the key code.
		it('runs no shortcut and no hotkey for a key of an input method', async () => {
			const onAction = vi.fn();
			await render(CommandTest, {
				inDialog: true,
				hotkey: 'Mod+K',
				registerShortcuts: true,
				onAction
			});
			for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
				const shortcut = hotkey('Y', { ctrlKey: true, shiftKey: true, ...init });
				expect(shortcut.defaultPrevented, JSON.stringify(init)).toBe(false);
				const open = hotkey('k', { ctrlKey: true, ...init });
				expect(open.defaultPrevented, JSON.stringify(init)).toBe(false);
			}
			expect(onAction).not.toHaveBeenCalled();
			expect(dialog()).toBeNull();
		});

		it('keeps a held shortcut from the browser, and acts one time', async () => {
			const onAction = vi.fn();
			await render(CommandTest, {
				inDialog: true,
				hotkey: 'Mod+K',
				registerShortcuts: true,
				onAction
			});
			hotkey('Y', { ctrlKey: true, shiftKey: true });
			const action = hotkey('Y', { ctrlKey: true, shiftKey: true, repeat: true });
			expect(action.defaultPrevented).toBe(true);
			expect(onAction).toHaveBeenCalledOnce();
			hotkey();
			expect(hotkey('k', { ctrlKey: true, repeat: true }).defaultPrevented).toBe(true);
			expect(dialog()?.getAttribute('data-state')).toBe('open');
		});

		it('leaves the keys of a text field alone', async () => {
			const onAction = vi.fn();
			await render(CommandTest, {
				inDialog: true,
				registerShortcuts: true,
				onAction,
				items: [{ id: 'c', label: 'Create', shortcut: 'C' }, ...ITEMS]
			});
			(page.getByLabelText('Before').element() as HTMLElement).focus();
			hotkey('c', {});
			expect(onAction).not.toHaveBeenCalled();
			(document.activeElement as HTMLElement).blur();
			hotkey('c', {});
			expect(onAction).toHaveBeenCalledOnce();
		});

		it('opens the menu on the page of a command', async () => {
			await render(CommandTest, {
				inDialog: true,
				registerShortcuts: true,
				items: [{ ...ITEMS[2], shortcut: 'Mod+J' }]
			});
			hotkey('j');
			await frame();
			expect(labels()).toEqual(['Light', 'Dark']);
		});

		it('is not in the name of the row, but in aria-keyshortcuts', async () => {
			await render(CommandTest);
			const shortcut = rows()[0].querySelector('[data-command-shortcut]')!;
			expect(rows()[0].getAttribute('aria-keyshortcuts')).toMatch(/^(Control|Meta)\+Shift\+Y$/);
			expect(shortcut.getAttribute('aria-hidden')).toBe('true');
			expect(shortcut.querySelectorAll('kbd')).toHaveLength(3);
		});
	});

	describe('a long list', () => {
		const many = Array.from({ length: 3000 }, (_, index) => ({
			id: index,
			label: `Row ${index}`,
			group: index < 1500 ? 'First' : 'Second',
			description: index % 3 ? undefined : 'Two lines'
		}));
		const list = () => document.querySelector<HTMLElement>('[role="listbox"]')!;
		const isInView = (row: Element | null) => {
			const box = list().getBoundingClientRect();
			const rect = row!.getBoundingClientRect();
			return rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1;
		};

		it('draws only the rows near the viewport, with the position of each one', async () => {
			await render(CommandTest, { items: many, tall: true });
			await frame();
			expect(rows().length).toBeLessThan(60);
			expect(rows()[1].getAttribute('aria-setsize')).toBe('3000');
			expect(rows()[1].getAttribute('aria-posinset')).toBe('2');
			expect(await axeViolations(document.body)).toBe('');
		});

		it('goes to each row with the keyboard, over rows of two heights', async () => {
			await render(CommandTest, { items: many, tall: true });
			await frame();
			input().focus();
			await userEvent.keyboard('{ArrowUp}');
			await vi.waitFor(() => expect(activeLabel()).toBe('Row 2999'));
			await frame();
			expect(isInView(active())).toBe(true);
			for (let step = 0; step < 12; step += 1) {
				await userEvent.keyboard('{ArrowUp}');
				await frame();
				expect(isInView(active())).toBe(true);
			}
			expect(activeLabel()).toBe('Row 2987');
			await userEvent.keyboard('{PageUp}');
			await frame();
			expect(isInView(active())).toBe(true);
		});

		it('does not jump when the rows above it get their height', async () => {
			await render(CommandTest, { items: many, tall: true });
			await frame();
			list().scrollTop = 60_000;
			await frame();
			await frame();
			for (let step = 0; step < 15; step += 1) {
				const box = list().getBoundingClientRect();
				const first = rows().find((row) => row.getBoundingClientRect().bottom > box.top + 20)!;
				const { id } = first;
				const before = first.getBoundingClientRect().top;
				list().scrollTop -= 40;
				await frame();
				const after = document.getElementById(id)!.getBoundingClientRect().top;
				expect(Math.abs(after - before - 40)).toBeLessThan(2);
			}
		});

		it('keeps the scroll of the user while `loading` adds rows', async () => {
			const view = await render(CommandTest, { items: many.slice(0, 200), filter: null });
			await frame();
			list().scrollTop = 3000;
			await frame();
			await view.rerender({ loading: true });
			await frame();
			await view.rerender({ loading: false, items: many.slice(0, 300) });
			await frame();
			expect(list().scrollTop).toBeCloseTo(3000, 0);
		});

		it('goes to the top for a new query', async () => {
			await render(CommandTest, { items: many });
			await frame();
			list().scrollTop = 5000;
			await frame();
			await type('row 29');
			await frame();
			expect(list().scrollTop).toBe(0);
			expect(isInView(active())).toBe(true);
		});
	});

	it('hydrates with no warning', { timeout: 30_000 }, async () => {
		const target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(
			'src/lib/command/root/command-test.svelte',
			{}
		);
		document.body.append(target);
		expect(rows()).toHaveLength(5);
		const warn = vi.spyOn(console, 'warn');
		const app = hydrate(CommandTest, { target, props: {} });
		flushSync();
		await tick();
		expect(warn.mock.calls).toEqual([]);
		expect(rows()).toHaveLength(5);
		await unmount(app);
		target.remove();
	});
});
