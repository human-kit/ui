import { TextSelection } from '../../internal/editor/state/index.js';
import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { textDoc } from '../../test-utils/composer.js';
import ComposerStateTest from './composer-state-test.svelte';
import type { ComposerContext, ComposerValue } from './context.svelte.js';

afterEach(() => {
	vi.restoreAllMocks();
});

async function setup(
	initial?: ComposerValue,
	mode: 'bind' | 'controlled' = 'bind',
	keep?: (next: ComposerValue) => ComposerValue
) {
	const warn = vi.spyOn(console, 'warn');
	let context: ComposerContext | undefined;
	const values: (ComposerValue | undefined)[] = [];
	const screen = await render(ComposerStateTest, {
		initial,
		mode,
		...(keep && { keep }),
		onContext: (next: ComposerContext) => (context = next),
		onValue: (next: ComposerValue | undefined) => values.push(next)
	});
	await expect.poll(() => context?.view).toBeTruthy();
	const content = document.querySelector<HTMLElement>('[data-testid="content"]') as HTMLElement;
	const instance = screen.component as unknown as {
		set: (value: ComposerValue | undefined) => void;
		get: () => ComposerValue | undefined;
	};
	const warnings = () =>
		warn.mock.calls.map((call) => call.map(String).join(' ')).filter((text) => text.length > 0);
	return { composer: context as ComposerContext, content, instance, values, warnings };
}

describe.each(['bind', 'controlled'] as const)(
	'Composer.Root, value in a deep $state (%s)',
	(mode) => {
		it('syncs both ways with no proxy warning and no update loop', async () => {
			const { composer, content, instance, values, warnings } = await setup(textDoc('Hi'), mode);
			const setValue = vi.spyOn(composer, 'setValue');

			await userEvent.click(content);
			composer.dispatch(composer.state.tr.setSelection(TextSelection.atEnd(composer.state.doc)));
			await userEvent.keyboard('!?');
			flushSync();
			expect(composer.text).toBe('Hi!?');
			expect(instance.get()).toEqual(textDoc('Hi!?'));
			if (mode === 'bind') {
				// The composer knows its own value when it comes back: it does not parse it again.
				expect(setValue).not.toHaveBeenCalled();
			}

			// A value from outside goes into the editor, and is not reported back as a new value.
			const before = values.length;
			instance.set(textDoc('From outside'));
			flushSync();
			expect(composer.text).toBe('From outside');
			expect(instance.get()).toEqual(textDoc('From outside'));
			expect(values.length - before).toBe(1);

			// Typing after an external change still reaches the bound value.
			await userEvent.keyboard('!');
			flushSync();
			expect(instance.get()).toEqual(textDoc('From outside!'));

			// The same document again, as a new object, changes nothing.
			const count = values.length;
			instance.set(textDoc('From outside!'));
			flushSync();
			expect(composer.text).toBe('From outside!');
			expect(values.length - count).toBeLessThanOrEqual(1);

			expect(warnings().filter((text) => text.includes('state_proxy_equality_mismatch'))).toEqual(
				[]
			);
			expect(warnings()).toEqual([]);
		});

		it('takes a nested proxy value with data in a node and keeps the bound value plain', async () => {
			const { composer, instance, warnings } = await setup(undefined, mode);
			instance.set({
				type: 'doc',
				content: [
					{
						type: 'paragraph',
						content: [
							{
								type: 'text',
								text: 'Linked',
								marks: [{ type: 'link', attrs: { href: 'https://example.com', title: null } }]
							}
						]
					}
				]
			});
			flushSync();
			expect(composer.text).toBe('Linked');
			composer.insertText('!', 7);
			flushSync();
			expect(instance.get()?.content?.[0].content?.[1]).toEqual({ type: 'text', text: '!' });
			expect(warnings()).toEqual([]);
		});

		it('shows what the parent makes of the text, and keeps the caret in its place', async () => {
			const upper = (next: ComposerValue) =>
				JSON.parse(JSON.stringify(next), (key, item) =>
					key === 'text' ? item.toUpperCase() : item
				) as ComposerValue;
			const { composer, content, instance, warnings } = await setup(textDoc('AC'), mode, upper);
			await userEvent.click(content);
			composer.dispatch(
				composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 2))
			);
			await userEvent.keyboard('b');
			expect(composer.text).toBe('ABC');
			expect(content.textContent).toBe('ABC');
			expect(instance.get()).toEqual(textDoc('ABC'));
			expect(composer.state.selection.head).toBe(3);
			await userEvent.keyboard('b');
			expect(composer.text).toBe('ABBC');
			expect(composer.state.selection.head).toBe(4);
			expect(warnings()).toEqual([]);
		});

		it('leaves nothing of its own on the value, and takes a frozen one', async () => {
			const keys: PropertyKey[] = [];
			const given: ComposerValue[] = [];
			const { composer, content, instance } = await setup(textDoc('a'), mode, (next) => {
				keys.push(...Reflect.ownKeys(next));
				given.push(next);
				return Object.freeze(next);
			});
			await userEvent.click(content);
			composer.dispatch(composer.state.tr.setSelection(TextSelection.atEnd(composer.state.doc)));
			await userEvent.keyboard('bc');
			flushSync();
			expect(composer.text).toBe('abc');
			expect(instance.get()).toEqual(textDoc('abc'));
			// A serializer of a server call can refuse an object with a symbol.
			for (const value of given) keys.push(...Reflect.ownKeys(value));
			expect(new Set(keys)).toEqual(new Set(['type', 'content']));
		});

		it('empties the editor when the bound value becomes an empty document', async () => {
			const { composer, instance, warnings } = await setup(textDoc('Hi'), mode);
			instance.set(textDoc(''));
			flushSync();
			expect(composer.isEmpty).toBe(true);
			expect(warnings()).toEqual([]);
		});
	}
);
