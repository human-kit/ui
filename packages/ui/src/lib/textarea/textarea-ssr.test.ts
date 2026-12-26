// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import TextAreaTest from './textarea-test.svelte';

function getTag(props: Record<string, unknown>) {
	const { body } = render(TextAreaTest, { props });
	return body.match(/<textarea[^>]*>/)?.[0] ?? '';
}

describe('TextArea SSR', () => {
	it('has the rows of the limit when the text surely fits, or surely does not', () => {
		const short = getTag({ autoResize: true, minRows: 3, value: 'Short' });
		expect(short).toContain('rows="3"');
		expect(short).not.toContain('field-sizing');

		const value = Array.from({ length: 12 }, (_, index) => `Line ${index}`).join('\n');
		const long = getTag({ autoResize: true, minRows: 2, maxRows: 6, value });
		expect(long).toContain('rows="6"');
		expect(long).not.toContain('field-sizing');
	});

	it('takes the size of the content when the text can wrap', () => {
		const tag = getTag({ autoResize: true, minRows: 2, maxRows: 6, value: 'word '.repeat(40) });
		expect(tag).toContain('field-sizing: content');
		expect(tag).toContain('min-height: 2lh');
		expect(tag).toContain('max-height: 6lh');
	});

	it('sets no size without autoResize', () => {
		const tag = getTag({ autoResize: false, value: 'word '.repeat(40) });
		expect(tag).not.toContain('rows=');
		expect(tag).not.toContain('style=');
	});
});
