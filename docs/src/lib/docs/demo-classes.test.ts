import { describe, expect, it } from 'vitest';
import { calendarDay, listRow, selectTrigger } from '../../content/demo-classes.js';
import { pageMarkdown } from './markdown-view.js';
import { usesSharedClasses, writeSharedClasses } from './shared-classes.js';

const demos = import.meta.glob('/src/content/**/demos/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

const shared = Object.entries(demos).filter(([, code]) => code.includes('demo-classes'));

describe('the code of a demo with the classes of its family', () => {
	it('has a name for each import of the module', () => {
		expect(shared.length).toBeGreaterThan(0);
		// An import that the code view does not know would stay in what the reader copies.
		for (const [path, code] of shared) expect(usesSharedClasses(code), path).toBe(true);
	});

	it.each(shared)('%s is complete on its own', (_, source) => {
		const code = writeSharedClasses(source);
		expect(code).not.toContain('demo-classes');
		expect(code).not.toMatch(/\b(listRow|popupList|selectTrigger|calendarDay)\b/);
		expect(code).not.toContain('undefined"');
		expect(code).not.toContain('${undefined}');
	});

	it('is what the markdown of a page has', () => {
		for (const [slug, classes] of [
			['select', selectTrigger.states],
			['listbox', listRow.touch],
			['datepicker', calendarDay.look]
		]) {
			const markdown = pageMarkdown(slug)!;
			expect(markdown, slug).toContain(classes);
			expect(markdown, slug).not.toContain('demo-classes');
		}
	});
});
