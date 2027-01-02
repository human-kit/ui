import { expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { pasteText } from '../../test-utils/paste.js';
import TagsInputReadsTest from './tags-input-reads-test.svelte';

const texts = (start: string, count: number) =>
	Array.from({ length: count }, (_, index) => `${start}-${index}`);

// A time limit fails on a slow machine, and the number of the reads does not change with it.
it('reads the list a fixed number of times in a long paste, and not one time for each tag', async () => {
	let reads = 0;
	const counted = (tags: string[]) =>
		new Proxy(tags, {
			get(target, key, receiver) {
				if (typeof key === 'string' && /^\d+$/.test(key)) reads += 1;
				return Reflect.get(target, key, receiver);
			}
		});
	let value = $state.raw(counted(texts('old', 200)));
	await render(TagsInputReadsTest, {
		get value() {
			return value;
		},
		set value(next) {
			value = counted(next);
		}
	});
	const field = page.getByRole('textbox', { name: 'Tags' });
	await userEvent.click(field);

	reads = 0;
	pasteText(field.element() as HTMLElement, texts('new', 200).join(','));
	await expect.poll(() => page.getByRole('listitem').all().length).toBe(400);
	expect(reads).toBeLessThan(10 * 400);
});
