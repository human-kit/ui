import { describe, expect, it } from 'vitest';
import { tagField } from '../../content/tag-field.js';
import { pageMarkdown } from './markdown-view.js';
import { usesSharedClasses, writeSharedClasses } from './shared-classes.js';

const demos = import.meta.glob('/src/content/**/demos/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

const shared = Object.entries(demos).filter(([, code]) => usesSharedClasses(code));

describe('the code of a demo with shared classes', () => {
	it('covers the demos of the fields with tags', () => {
		expect(shared.map(([path]) => path.slice('/src/content/'.length)).sort()).toEqual([
			'combobox/demos/tags.svelte',
			'tags-input/demos/hero.svelte',
			'tags-input/demos/suggestions.svelte',
			'tags-input/demos/validation.svelte'
		]);
		// An import that the code view does not know would stay in what the reader copies.
		for (const [path, code] of Object.entries(demos)) {
			expect(code.includes('tag-field'), path).toBe(usesSharedClasses(code));
		}
	});

	it.each(shared)('%s is complete on its own', (_, source) => {
		const code = writeSharedClasses(source);
		expect(code).not.toContain('tagField');
		expect(code).not.toContain('tag-field');
		expect(code).not.toContain('undefined"');
		expect(code).toContain(`class="${tagField.name}"`);
		expect(code).toContain(tagField.tag);
		expect(code).toContain(tagField.remove);
		expect(code).toContain(tagField.input);
		expect(code).toContain(tagField.box);
		expect(code).toContain(tagField.rows);
	});

	it('is what the markdown of a page has', () => {
		for (const slug of ['tags-input', 'combobox']) {
			const markdown = pageMarkdown(slug)!;
			expect(markdown).toContain(tagField.tag);
			expect(markdown).not.toContain('tagField');
		}
	});
});
