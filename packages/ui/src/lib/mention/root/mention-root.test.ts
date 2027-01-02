import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from './mention-test.svelte';
import { axeViolations } from '../../test-utils/axe.js';
import { LINE_END } from '../../test-utils/keys.js';

function field(): HTMLTextAreaElement {
	return document.querySelector('[data-mention-field]') as HTMLTextAreaElement;
}

function options(): string[] {
	return Array.from(document.querySelectorAll('[data-mention-popup] [role="option"]')).map(
		(option) => option.textContent?.trim() ?? ''
	);
}

function activeText(): string | null {
	const id = field().getAttribute('aria-activedescendant');
	return id ? (document.getElementById(id)?.textContent?.trim() ?? null) : null;
}

function popupOpen() {
	return document.querySelector('[data-mention-popup][data-state="open"]') !== null;
}

function valueText() {
	return document.querySelector('[data-testid="value"]')?.textContent ?? '';
}

/** Types like a virtual keyboard: the text changes and `input` fires, with no `keydown`. */
function typeWithoutKeys(element: HTMLTextAreaElement | HTMLInputElement, data: string) {
	const caret = element.selectionEnd ?? element.value.length;
	element.setRangeText(data, caret, caret, 'end');
	element.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data }));
}

beforeEach(async () => {
	// The pointer of an earlier file can rest where the popup opens.
	await userEvent.hover(document.body, { position: { x: 0, y: 0 } }).catch(() => {});
});

describe('Mention.Root', () => {
	describe('Triggers', () => {
		it('opens the suggestions at a trigger, and filters them by the query', async () => {
			await render(MentionTest);
			await userEvent.click(field());
			await userEvent.keyboard('Hi @');

			await expect.poll(popupOpen).toBe(true);
			expect(options()).toEqual(['Ana Gómez', 'Bruno Díaz', 'Carla Ruiz']);

			await userEvent.keyboard('br');
			await expect.poll(options).toEqual(['Bruno Díaz']);
		});

		it.each([
			['gimenez', 'Sol Giménez'],
			['GOMEZ', 'Ana Gómez'],
			['lucia', 'Lucía Núñez'],
			['nunez', 'Lucía Núñez'],
			['brúno', 'Bruno']
		])('finds a name by the query %s, with or without accents', async (query, found) => {
			const names = ['Sol Giménez', 'Ana Gómez', 'Lucía Núñez', 'Bruno'];
			const items = names.map((label) => ({ id: label, label }));
			await render(MentionTest, { triggers: [{ char: '@', items }] });
			await userEvent.click(field());
			await userEvent.keyboard(`@${query}`);
			await expect.poll(options).toEqual([found]);
		});

		it('does not open in the middle of a word, for example in an email address', async () => {
			await render(MentionTest);
			await userEvent.click(field());
			await userEvent.keyboard('mail@example');
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(popupOpen()).toBe(false);
		});

		it('closes when the query ends with a space', async () => {
			await render(MentionTest);
			await userEvent.click(field());
			await userEvent.keyboard('@an');
			await expect.poll(popupOpen).toBe(true);
			await userEvent.keyboard(' ');
			await expect.poll(popupOpen).toBe(false);
		});

		it('uses the suggestions of each trigger', async () => {
			const onQueryChange = vi.fn();
			await render(MentionTest, { onQueryChange });
			await userEvent.click(field());
			await userEvent.keyboard('#');
			await expect.poll(options).toEqual(['design', 'release']);
			expect(document.querySelector('[data-mention-popup]')?.getAttribute('data-trigger')).toBe(
				'#'
			);
			expect(field().getAttribute('data-trigger')).toBe('#');

			await userEvent.keyboard(' @c');
			await expect.poll(options).toEqual(['Carla Ruiz']);
			expect(onQueryChange).toHaveBeenLastCalledWith({ trigger: '@', query: 'c' });
		});

		it('shows the items that come after the trigger', async () => {
			const [ana, bruno, carla] = ['Ana', 'Bruno', 'Carla'].map((label) => ({ id: label, label }));
			const people = (...items: object[]) => ({ triggers: [{ char: '@', items }] });
			const { rerender } = await render(MentionTest, people());
			await userEvent.click(field());
			await userEvent.keyboard('@');
			const empty = () => document.querySelector('[data-mention-empty]')?.textContent?.trim();
			await expect.poll(empty).toBe('Nothing to show');
			await rerender(people(ana, bruno));
			await expect.poll(options).toEqual(['Ana', 'Bruno']);
			expect(activeText()).toBe('Ana');
			// The active option stays, and the query filters the new items.
			await userEvent.keyboard('{ArrowDown}');
			await rerender(people(ana, bruno, carla));
			await expect.poll(options).toEqual(['Ana', 'Bruno', 'Carla']);
			expect(activeText()).toBe('Bruno');
			await userEvent.keyboard('c');
			await expect.poll(options).toEqual(['Carla']);
			await rerender(people(ana, bruno));
			await expect.poll(empty).toBe('No match for c');
		});

		it('opens again when the caret moves back into a query', async () => {
			await render(MentionTest);
			await userEvent.click(field());
			await userEvent.keyboard('@br and more');
			await expect.poll(popupOpen).toBe(false);
			field().setSelectionRange(3, 3);
			field().dispatchEvent(new Event('click', { bubbles: true }));
			await expect.poll(popupOpen).toBe(true);
			await expect.poll(options).toEqual(['Bruno Díaz']);
		});

		it('detects a trigger from input events alone, with no keydown', async () => {
			await render(MentionTest);
			const element = field();
			element.focus();
			typeWithoutKeys(element, 'Hi ');
			typeWithoutKeys(element, '@');
			await expect.poll(popupOpen).toBe(true);
			typeWithoutKeys(element, 'ca');
			await expect.poll(options).toEqual(['Carla Ruiz']);
		});

		it('reads no trigger and handles no key during an IME composition', async () => {
			await render(MentionTest);
			const element = field();
			element.focus();
			element.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
			element.setRangeText('@', 0, 0, 'end');
			element.dispatchEvent(
				new InputEvent('input', {
					bubbles: true,
					inputType: 'insertCompositionText',
					isComposing: true
				})
			);
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(popupOpen()).toBe(false);

			element.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '@' }));
			await expect.poll(popupOpen).toBe(true);

			// Enter that confirms a composition does not pick an option.
			const enter = new KeyboardEvent('keydown', {
				key: 'Enter',
				bubbles: true,
				cancelable: true,
				isComposing: true
			});
			element.dispatchEvent(enter);
			expect(enter.defaultPrevented).toBe(false);
			expect(element.value).toBe('@');
		});
	});

	describe('Keyboard', () => {
		it('moves the active option with the arrow keys, and loops', async () => {
			await render(MentionTest);
			await userEvent.click(field());
			await userEvent.keyboard('@');
			await expect.poll(activeText).toBe('Ana Gómez');
			await userEvent.keyboard('{ArrowDown}');
			expect(activeText()).toBe('Bruno Díaz');
			await userEvent.keyboard('{ArrowUp}{ArrowUp}');
			expect(activeText()).toBe('Carla Ruiz');
			await userEvent.keyboard('{ArrowDown}');
			expect(activeText()).toBe('Ana Gómez');
			await userEvent.keyboard('{PageDown}');
			expect(activeText()).toBe('Carla Ruiz');
			await userEvent.keyboard('{PageUp}');
			expect(activeText()).toBe('Ana Gómez');
			// The caret did not move: the keys went to the list.
			expect(field().selectionStart).toBe(1);
		});

		it('skips a disabled option', async () => {
			await render(MentionTest, { disabledId: 'user:2' });
			await userEvent.click(field());
			await userEvent.keyboard('@');
			await expect.poll(activeText).toBe('Ana Gómez');
			await userEvent.keyboard('{ArrowDown}');
			expect(activeText()).toBe('Carla Ruiz');
		});

		it('inserts the token with Enter, puts a space and the caret after it, and closes', async () => {
			const onSelect = vi.fn();
			await render(MentionTest, { onSelect });
			await userEvent.click(field());
			await userEvent.keyboard('Hi @br');
			await expect.poll(activeText).toBe('Bruno Díaz');
			await userEvent.keyboard('{Enter}');

			expect(field().value).toBe('Hi @Bruno Díaz ');
			expect(field().selectionStart).toBe('Hi @Bruno Díaz '.length);
			expect(popupOpen()).toBe(false);
			await expect.poll(valueText).toBe('Hi @[Bruno Díaz](user:2) ');
			expect(onSelect).toHaveBeenCalledWith({
				token: { trigger: '@', id: 'user:2', label: 'Bruno Díaz' },
				item: { id: 'user:2', label: 'Bruno Díaz' },
				trigger: '@',
				query: 'br'
			});
			// The text goes on after the token.
			await userEvent.keyboard('ok');
			await expect.poll(valueText).toBe('Hi @[Bruno Díaz](user:2) ok');
		});

		it('inserts the token with Tab and keeps the focus in the field', async () => {
			await render(MentionTest, { field: 'input' });
			await userEvent.click(field());
			await userEvent.keyboard('@ca{Tab}');
			expect(field().value).toBe('@Carla Ruiz ');
			expect(document.activeElement).toBe(field());
		});

		it('does not put a space when insertSpace is off', async () => {
			await render(MentionTest, { insertSpace: false });
			await userEvent.click(field());
			await userEvent.keyboard('@an{Enter}');
			expect(field().value).toBe('@Ana Gómez');
		});

		it('moves over a space that is already after the query', async () => {
			await render(MentionTest, { defaultValue: '@an world' });
			const element = field();
			await userEvent.click(element);
			element.setSelectionRange(3, 3);
			element.dispatchEvent(new Event('click', { bubbles: true }));
			await expect.poll(activeText).toBe('Ana Gómez');
			await userEvent.keyboard('{Enter}');
			expect(element.value).toBe('@Ana Gómez world');
			expect(element.selectionStart).toBe('@Ana Gómez '.length);
		});

		it('closes with Escape, keeps the text, and stays closed for the same mention', async () => {
			const onOpenChange = vi.fn();
			await render(MentionTest, { onOpenChange });
			await userEvent.click(field());
			await userEvent.keyboard('@a');
			await expect.poll(popupOpen).toBe(true);
			await userEvent.keyboard('{Escape}');
			await expect.poll(popupOpen).toBe(false);
			expect(field().value).toBe('@a');
			expect(onOpenChange).toHaveBeenLastCalledWith(false);

			await userEvent.keyboard('n');
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(popupOpen()).toBe(false);

			// A new trigger opens them again.
			await userEvent.keyboard(' @');
			await expect.poll(popupOpen).toBe(true);
		});

		it('lets Escape close a dialog when the suggestions are closed', async () => {
			await render(MentionTest);
			const onKeydown = vi.fn();
			document.addEventListener('keydown', onKeydown);
			await userEvent.click(field());
			await userEvent.keyboard('@');
			await userEvent.keyboard('{Escape}');
			expect(onKeydown).not.toHaveBeenCalledWith(expect.objectContaining({ key: 'Escape' }));
			await userEvent.keyboard('{Escape}');
			expect(onKeydown).toHaveBeenCalledWith(expect.objectContaining({ key: 'Escape' }));
			document.removeEventListener('keydown', onKeydown);
		});
	});

	describe('Pointer', () => {
		it('inserts the token on a click, and the field keeps the focus', async () => {
			await render(MentionTest);
			await userEvent.click(field());
			await userEvent.keyboard('Hey @');
			await expect.poll(popupOpen).toBe(true);
			const option = Array.from(document.querySelectorAll('[role="option"]')).find(
				(element) => element.textContent?.trim() === 'Carla Ruiz'
			) as HTMLElement;
			await userEvent.click(option);
			expect(document.activeElement).toBe(field());
			expect(field().value).toBe('Hey @Carla Ruiz ');
			await expect.poll(popupOpen).toBe(false);
		});

		it('closes when the field loses the focus', async () => {
			await render(MentionTest);
			await userEvent.click(field());
			await userEvent.keyboard('@');
			await expect.poll(popupOpen).toBe(true);
			field().blur();
			await expect.poll(popupOpen).toBe(false);
		});
	});

	describe('Accessibility', () => {
		it('sets the combobox attributes on an input only while the suggestions show', async () => {
			await render(MentionTest, { id: 'aria', field: 'input' });
			const element = field();
			expect(element.getAttribute('role')).toBeNull();
			expect(element.getAttribute('aria-expanded')).toBeNull();
			expect(element.getAttribute('aria-autocomplete')).toBe('list');

			await userEvent.click(element);
			await userEvent.keyboard('@');
			await expect.poll(() => element.getAttribute('role')).toBe('combobox');
			expect(element.getAttribute('aria-expanded')).toBe('true');
			expect(element.getAttribute('aria-haspopup')).toBe('listbox');
			expect(element.getAttribute('aria-controls')).toBe('mention-listbox-aria');
			const listbox = document.getElementById('mention-listbox-aria');
			expect(listbox?.getAttribute('role')).toBe('listbox');
			expect(listbox?.getAttribute('aria-label')).toBe('People');
			expect(activeText()).toBe('Ana Gómez');
			expect(
				document
					.getElementById(element.getAttribute('aria-activedescendant') ?? '')
					?.getAttribute('data-focused')
			).toBe('true');

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => element.getAttribute('role')).toBeNull();
			expect(element.getAttribute('aria-expanded')).toBeNull();
			expect(element.getAttribute('aria-controls')).toBeNull();
			expect(element.getAttribute('aria-activedescendant')).toBeNull();
		});

		it('keeps the textbox role of a textarea, with the other combobox attributes', async () => {
			await render(MentionTest, { id: 'area' });
			const element = field();
			await userEvent.click(element);
			await userEvent.keyboard('@');
			await expect.poll(() => element.getAttribute('aria-controls')).toBe('mention-listbox-area');
			expect(element.getAttribute('role')).toBeNull();
			expect(element.getAttribute('aria-expanded')).toBeNull();
			expect(element.getAttribute('aria-haspopup')).toBe('listbox');
			expect(element.getAttribute('aria-autocomplete')).toBe('list');
			expect(element.hasAttribute('data-open')).toBe(true);
			expect(activeText()).toBe('Ana Gómez');
		});

		it('has no axe violation while the suggestions show, in an input and in a textarea', async () => {
			const first = await render(MentionTest, { field: 'input' });
			await userEvent.click(field());
			await userEvent.keyboard('@');
			await expect.poll(popupOpen).toBe(true);
			expect(await axeViolations(document.body)).toBe('');
			first.unmount();

			await render(MentionTest, { field: 'textarea' });
			await userEvent.click(field());
			await userEvent.keyboard('@zzz');
			await expect.poll(() => document.querySelector('[data-mention-empty]')).not.toBeNull();
			expect(await axeViolations(document.body)).toBe('');
		});
	});

	describe('Value', () => {
		it('reads the default value into plain text and token ranges', async () => {
			const onValueChange = vi.fn();
			await render(MentionTest, {
				defaultValue: 'Hi @[Ana Gómez](user:1), see #[design](topic:1)',
				onValueChange
			});
			expect(field().value).toBe('Hi @Ana Gómez, see #design');

			await userEvent.click(field());
			await userEvent.keyboard(`${LINE_END}!`);
			expect(onValueChange).toHaveBeenLastCalledWith(
				'Hi @[Ana Gómez](user:1), see #[design](topic:1)!',
				expect.objectContaining({
					text: 'Hi @Ana Gómez, see #design!',
					ranges: [
						{ start: 3, end: 13, token: { trigger: '@', id: 'user:1', label: 'Ana Gómez' } },
						{ start: 19, end: 26, token: { trigger: '#', id: 'topic:1', label: 'design' } }
					]
				})
			);
		});

		it('makes a token plain text when an edit goes into it', async () => {
			await render(MentionTest, { defaultValue: '@[Ana Gómez](user:1) ok' });
			const element = field();
			await userEvent.click(element);
			element.setSelectionRange(10, 10);
			await userEvent.keyboard('{Backspace}');
			expect(element.value).toBe('@Ana Góme ok');
			await expect.poll(valueText).toBe('@Ana Góme ok');
		});

		it('writes the value to a hidden input for a form', async () => {
			await render(MentionTest, { name: 'message', defaultValue: '@[Ana Gómez](user:1)' });
			const hidden = document.querySelector(
				'input[type="hidden"][name="message"]'
			) as HTMLInputElement;
			expect(hidden.value).toBe('@[Ana Gómez](user:1)');
			expect(field().getAttribute('name')).toBeNull();
		});

		it.each(['input', 'textarea'] as const)(
			'sends the value of the %s in its form, and none when it is disabled',
			async (type) => {
				const form = document.createElement('form');
				form.id = 'mention-form';
				document.body.append(form);
				const sent = () => [...new FormData(form)];
				const props = { field: type, name: 'message', defaultValue: '@[Ana Gómez](user:1)' };
				const { rerender } = await render(MentionTest, {
					...props,
					fieldProps: { form: 'mention-form' }
				});
				expect(sent()).toEqual([['message', '@[Ana Gómez](user:1)']]);
				await rerender({ fieldProps: { form: 'mention-form', disabled: true } });
				expect(sent()).toEqual([]);
				form.remove();
			}
		);
	});

	describe('Atomic delete', () => {
		it('selects the whole token on the first Backspace, and deletes it on the next', async () => {
			await render(MentionTest, { atomicDelete: true, defaultValue: 'Hi @[Ana Gómez](user:1)' });
			const element = field();
			await userEvent.click(element);
			element.setSelectionRange(element.value.length, element.value.length);
			await userEvent.keyboard('{Backspace}');
			expect(element.value).toBe('Hi @Ana Gómez');
			expect([element.selectionStart, element.selectionEnd]).toEqual([3, 13]);
			await userEvent.keyboard('{Backspace}');
			expect(element.value).toBe('Hi ');
			await expect.poll(valueText).toBe('Hi ');
		});

		it('selects the whole token on Delete at its start', async () => {
			await render(MentionTest, { atomicDelete: true, defaultValue: '@[Ana Gómez](user:1)!' });
			const element = field();
			await userEvent.click(element);
			element.setSelectionRange(0, 0);
			await userEvent.keyboard('{Delete}');
			expect([element.selectionStart, element.selectionEnd]).toEqual([0, 10]);
			await userEvent.keyboard('{Delete}');
			expect(element.value).toBe('!');
		});

		it('deletes one character when atomicDelete is off', async () => {
			await render(MentionTest, { defaultValue: 'Hi @[Ana Gómez](user:1)' });
			const element = field();
			await userEvent.click(element);
			element.setSelectionRange(element.value.length, element.value.length);
			await userEvent.keyboard('{Backspace}');
			expect(element.value).toBe('Hi @Ana Góme');
			await expect.poll(valueText).toBe('Hi @Ana Góme');
		});
	});

	describe('Async suggestions', () => {
		it('waits for the debounce, shows the loading state, and ignores a stale answer', async () => {
			const resolvers: Array<{ query: string; resolve: (items: object[]) => void }> = [];
			const search = vi.fn(
				(query: string) =>
					new Promise<object[]>((resolve) => {
						resolvers.push({ query, resolve });
					})
			);
			await render(MentionTest, {
				triggers: [{ char: '@', items: search, debounce: 300 }]
			});
			await userEvent.click(field());
			await userEvent.keyboard('@a');
			await expect.poll(() => document.querySelector('[data-mention-loading]')).not.toBeNull();
			expect(document.querySelector('[data-mention-popup]')?.hasAttribute('data-loading')).toBe(
				true
			);
			// The keys came faster than the debounce: one request, for the last query.
			await expect.poll(() => search.mock.calls.length).toBe(1);
			expect(search.mock.calls[0][0]).toBe('a');

			await userEvent.keyboard('n');
			await expect.poll(() => search.mock.calls.length).toBe(2);
			const [first, second] = resolvers;
			second.resolve([{ id: 'user:1', label: 'Ana Gómez' }]);
			await expect.poll(options).toEqual(['Ana Gómez']);
			// The answer to the older query comes last, and the list does not change.
			first.resolve([{ id: 'user:9', label: 'Stale' }]);
			await new Promise((resolve) => setTimeout(resolve, 20));
			expect(options()).toEqual(['Ana Gómez']);
			expect(document.querySelector('[data-mention-loading]')).toBeNull();
		});

		it('aborts the signal of an older request', async () => {
			const signals: AbortSignal[] = [];
			await render(MentionTest, {
				triggers: [
					{
						char: '@',
						debounce: 0,
						items: (_query: string, { signal }: { signal: AbortSignal }) => {
							signals.push(signal);
							return new Promise<object[]>(() => {});
						}
					}
				]
			});
			await userEvent.click(field());
			await userEvent.keyboard('@a');
			await expect.poll(() => signals.length).toBe(2);
			expect(signals[0].aborted).toBe(true);
			expect(signals[1].aborted).toBe(false);
		});

		it('shows the no-results state and the empty state', async () => {
			await render(MentionTest, {
				triggers: [{ char: '@', debounce: 0, items: async (query: string) => (query ? [] : []) }]
			});
			await userEvent.click(field());
			await userEvent.keyboard('@');
			const popup = () => document.querySelector('[data-mention-popup]');
			await expect.poll(() => popup()?.hasAttribute('data-empty')).toBe(true);
			expect(document.querySelector('[data-mention-empty]')?.getAttribute('data-reason')).toBe(
				'empty'
			);
			await userEvent.keyboard('zz');
			await expect.poll(() => popup()?.hasAttribute('data-no-results')).toBe(true);
			expect(document.querySelector('[data-mention-empty]')?.textContent?.trim()).toBe(
				'No match for zz'
			);
		});

		it('shows the error state when the source fails', async () => {
			await render(MentionTest, {
				triggers: [
					{
						char: '@',
						debounce: 0,
						items: async () => {
							throw new Error('offline');
						}
					}
				]
			});
			await userEvent.click(field());
			await userEvent.keyboard('@');
			await expect
				.poll(() => document.querySelector('[data-mention-popup]')?.hasAttribute('data-error'))
				.toBe(true);
		});
	});

	describe('Position', () => {
		it('puts the popup under the trigger, and keeps it there while the user types', async () => {
			await render(MentionTest, { field: 'input' });
			await userEvent.click(field());
			await userEvent.keyboard('Hello @');
			const popup = () => document.querySelector('[data-mention-popup]') as HTMLElement;
			await expect.poll(() => popup()?.style.left).not.toBe('');
			const fieldRect = field().getBoundingClientRect();
			const left = parseFloat(popup().style.left);
			// Six monospace characters and the padding and border of the field: past its left edge.
			expect(left).toBeGreaterThan(fieldRect.left + 40);
			expect(parseFloat(popup().style.top)).toBeGreaterThan(fieldRect.top);
			await userEvent.keyboard('an');
			await new Promise((resolve) => requestAnimationFrame(resolve));
			expect(parseFloat(popup().style.left)).toBeCloseTo(left, 0);
		});
	});
});
