import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { byTestId, setupComposer, textDoc } from '../../test-utils/composer.js';
import type { ComposerRootProps } from '../types.js';
import ComposerTest from './composer-test.svelte';
import type { ComposerContext, ComposerValue } from './context.svelte.js';

type Block = NonNullable<ComposerValue['content']>[number];

const paragraph = (text = ''): Block => textDoc(text).content![0];
const doc = (...content: Block[]): ComposerValue => ({ type: 'doc', content });
const two = doc(paragraph('one'), paragraph('two'));

/** The names of the blocks, with their children: `blockquote(paragraph,paragraph)`. */
function shape(composer: ComposerContext) {
	const walk = (node: ComposerValue): string =>
		node.type === 'paragraph' || node.type === 'codeBlock' || !node.content
			? node.type
			: `${node.type}(${node.content.map(walk).join(',')})`;
	return composer.value.content!.map(walk).join(' ');
}

async function setup(defaultValue: ComposerValue, props: Partial<ComposerRootProps> = {}) {
	const result = await setupComposer(ComposerTest, { defaultValue, ...props });
	await userEvent.click(result.content);
	await userEvent.keyboard('{Control>}{End}{/Control}');
	return result;
}

const selectAll = () => userEvent.keyboard('{Control>}a{/Control}');
const undo = () => userEvent.keyboard('{Control>}z{/Control}');

describe('Composer: a block toggle after Select all', () => {
	it.each([
		['bulletList', 'bulletList(listItem(paragraph),listItem(paragraph))'],
		['orderedList', 'orderedList(listItem(paragraph),listItem(paragraph))'],
		['blockquote', 'blockquote(paragraph,paragraph)'],
		['codeBlock', 'codeBlock codeBlock']
	])('turns %s on and off with the same button', async (name, applied) => {
		const { composer } = await setup(two);
		const button = byTestId(name);
		const pressed = () =>
			button.getAttribute('aria-pressed') === 'true' || button.hasAttribute('data-active');
		await selectAll();
		await userEvent.click(button);
		expect(shape(composer)).toBe(applied);
		await expect.poll(pressed).toBe(true);
		await userEvent.click(button);
		expect(shape(composer)).toBe('paragraph paragraph');
		expect(composer.text).toBe('one\ntwo');
		await expect.poll(pressed).toBe(false);
		await undo();
		expect(shape(composer)).toBe(applied);
	});

	it('takes the quote off a list, and the list stays', async () => {
		const { composer } = await setup(two);
		await selectAll();
		composer.run('bulletList');
		composer.run('blockquote');
		const list = 'bulletList(listItem(paragraph),listItem(paragraph))';
		expect(shape(composer)).toBe(`blockquote(${list})`);
		expect(composer.isActive('blockquote')).toBe(true);
		expect(composer.isActive('bulletList')).toBe(true);
		composer.run('blockquote');
		expect(shape(composer)).toBe(list);
	});

	it('takes the quote off from a caret in a list in the quote', async () => {
		const { composer } = await setup(textDoc('one'));
		composer.run('bulletList');
		await selectAll();
		composer.run('blockquote');
		await userEvent.keyboard('{Control>}{End}{/Control}');
		composer.run('blockquote');
		expect(shape(composer)).toBe('bulletList(listItem(paragraph))');
	});

	it('is not on when only a part of the selection has the block', async () => {
		const { composer } = await setup(
			doc({ type: 'blockquote', content: [paragraph('one')] }, paragraph('two'))
		);
		await selectAll();
		expect(composer.isActive('blockquote')).toBe(false);
		expect(composer.isActive('paragraph')).toBe(true);
		composer.run('blockquote');
		expect(composer.isActive('blockquote')).toBe(true);
		composer.run('blockquote');
		expect(shape(composer)).toBe('blockquote(paragraph) paragraph');
	});

	it('changes the kind of a list, and back', async () => {
		const { composer } = await setup(two);
		await selectAll();
		composer.run('bulletList');
		composer.run('orderedList');
		expect(shape(composer)).toBe('orderedList(listItem(paragraph),listItem(paragraph))');
		expect(composer.isActive('orderedList')).toBe(true);
		expect(composer.isActive('bulletList')).toBe(false);
		composer.run('orderedList');
		expect(shape(composer)).toBe('paragraph paragraph');
	});
});
