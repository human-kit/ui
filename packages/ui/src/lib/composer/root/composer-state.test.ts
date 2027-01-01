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

async function setup(initial?: ComposerValue, mode: 'bind' | 'controlled' = 'bind') {
	const warn = vi.spyOn(console, 'warn');
	let context: ComposerContext | undefined;
	const values: (ComposerValue | undefined)[] = [];
	const screen = await render(ComposerStateTest, {
		initial,
		mode,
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

		it('empties the editor when the bound value becomes an empty document', async () => {
			const { composer, instance, warnings } = await setup(textDoc('Hi'), mode);
			instance.set(textDoc(''));
			flushSync();
			expect(composer.isEmpty).toBe(true);
			expect(warnings()).toEqual([]);
		});
	}
);
