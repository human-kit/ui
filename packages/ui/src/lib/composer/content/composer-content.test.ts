import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { pasteHTML, setupComposer, textDoc } from '../../test-utils/composer.js';
import ComposerTest from '../root/composer-test.svelte';

function marksOf(value: {
	content?: { content?: { marks?: { type: string }[]; text?: string }[] }[];
}) {
	return (value.content?.[0].content ?? []).map((node) => ({
		text: node.text,
		marks: (node.marks ?? []).map((mark) => mark.type)
	}));
}

async function typeInto(content: HTMLElement, text: string) {
	await userEvent.click(content);
	await userEvent.keyboard(text);
}

describe('Composer.Content', () => {
	it('is a labelled multi-line textbox with its placeholder', async () => {
		const { screen, composer, content } = await setupComposer(ComposerTest, {
			placeholder: 'Write a message'
		});
		const textbox = screen.getByRole('textbox', { name: 'Message' });
		expect(textbox.element()).toBe(content);
		expect(content.getAttribute('aria-multiline')).toBe('true');
		expect(content.getAttribute('aria-placeholder')).toBe('Write a message');
		expect(content.getAttribute('contenteditable')).toBe('true');
		expect(content.getAttribute('translate')).toBe('no');
		expect(content.classList.contains('ProseMirror')).toBe(true);
		expect(content.getAttribute('data-empty')).toBe('true');
		expect(content.style.whiteSpace).toBe('pre-wrap');
		expect(content.querySelector('p')?.getAttribute('data-placeholder')).toBe('Write a message');

		composer.insertText('Hi');
		await expect.poll(() => content.hasAttribute('data-empty')).toBe(false);
		expect(content.querySelector('p')?.hasAttribute('data-placeholder')).toBe(false);
	});

	it('follows a new placeholder', async () => {
		const { screen, content } = await setupComposer(ComposerTest, { placeholder: 'One' });
		await screen.rerender({ placeholder: 'Two' });
		await expect
			.poll(() => content.querySelector('p')?.getAttribute('data-placeholder'))
			.toBe('Two');
		expect(content.getAttribute('aria-placeholder')).toBe('Two');
	});

	it('tracks the focus', async () => {
		const { composer, content } = await setupComposer(ComposerTest);
		await userEvent.click(content);
		expect(composer.focused).toBe(true);
		expect(content.getAttribute('data-focused')).toBe('true');
		content.blur();
		await expect.poll(() => composer.focused).toBe(false);
	});

	describe('Markdown shortcuts', () => {
		it.each([
			['**bold** ', 'bold', 'bold'],
			['*italic* ', 'italic', 'italic'],
			['~~gone~~ ', 'gone', 'strike'],
			['`code` ', 'code', 'code']
		])('turns %s into a mark', async (typed, text, mark) => {
			const { composer, content } = await setupComposer(ComposerTest);
			await typeInto(content, typed);
			expect(marksOf(composer.value)).toEqual([
				{ text, marks: [mark] },
				{ text: ' ', marks: [] }
			]);
		});

		it('does not take a bold delimiter for italic', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await typeInto(content, 'a **b**');
			expect(marksOf(composer.value)).toEqual([
				{ text: 'a ', marks: [] },
				{ text: 'b', marks: ['bold'] }
			]);
		});

		it.each([
			['- ', 'bulletList'],
			['* ', 'bulletList'],
			['1. ', 'orderedList'],
			['> ', 'blockquote'],
			['```', 'codeBlock']
		])('turns %s into a block', async (typed, type) => {
			const { composer, content } = await setupComposer(ComposerTest);
			await typeInto(content, typed);
			expect(composer.state.doc.firstChild?.type.name).toBe(type);
			expect(composer.text).toBe('');
		});

		it('starts a numbered list at the typed number', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await typeInto(content, '3. x');
			expect(composer.state.doc.firstChild?.attrs.order).toBe(3);
		});

		it('takes the shortcut back with Backspace', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await typeInto(content, '- ');
			expect(composer.state.doc.firstChild?.type.name).toBe('bulletList');
			await userEvent.keyboard('{Backspace}');
			expect(composer.state.doc.firstChild?.type.name).toBe('paragraph');
			expect(composer.text).toBe('- ');
		});

		it('does not apply mark shortcuts in a code block', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await typeInto(content, '```**x** ');
			expect(composer.state.doc.firstChild?.type.name).toBe('codeBlock');
			expect(composer.text).toBe('**x** ');
		});
	});

	describe('keyboard shortcuts', () => {
		it('toggles marks with Mod+B, Mod+I, Mod+E and Mod+Shift+X', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await userEvent.click(content);
			await userEvent.keyboard('{Control>}b{/Control}a{Control>}b{/Control}');
			await userEvent.keyboard('{Control>}i{/Control}b{Control>}i{/Control}');
			await userEvent.keyboard(
				'{Control>}{Shift>}x{/Shift}{/Control}c{Control>}{Shift>}x{/Shift}{/Control}'
			);
			await userEvent.keyboard('{Control>}e{/Control}d');
			expect(marksOf(composer.value)).toEqual([
				{ text: 'a', marks: ['bold'] },
				{ text: 'b', marks: ['italic'] },
				{ text: 'c', marks: ['strike'] },
				{ text: 'd', marks: ['code'] }
			]);
		});

		it('undoes and redoes with Mod+Z and Mod+Shift+Z', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await typeInto(content, 'abc');
			await userEvent.keyboard('{Control>}z{/Control}');
			expect(composer.text).toBe('');
			await userEvent.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
			expect(composer.text).toBe('abc');
			await userEvent.keyboard('{Control>}z{/Control}{Control>}y{/Control}');
			expect(composer.text).toBe('abc');
		});

		it('toggles blocks with Mod+Shift+7, 8 and 9', async () => {
			const { composer, content } = await setupComposer(ComposerTest, {
				defaultValue: textDoc('x')
			});
			await userEvent.click(content);
			await userEvent.keyboard('{Control>}{Shift>}8{/Shift}{/Control}');
			expect(composer.state.doc.firstChild?.type.name).toBe('bulletList');
			await userEvent.keyboard('{Control>}{Shift>}7{/Shift}{/Control}');
			expect(composer.state.doc.firstChild?.type.name).toBe('orderedList');
			await userEvent.keyboard('{Control>}{Shift>}7{/Shift}{/Control}');
			await userEvent.keyboard('{Control>}{Shift>}9{/Shift}{/Control}');
			expect(composer.state.doc.firstChild?.type.name).toBe('blockquote');
		});

		it('continues a list on Enter and leaves it on an empty item', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await typeInto(content, '- a{Enter}b{Enter}{Enter}c');
			const [list, paragraph] = composer.value.content ?? [];
			expect(list.type).toBe('bulletList');
			expect(list.content).toHaveLength(2);
			expect(paragraph.type).toBe('paragraph');
		});

		it('indents a list item with Mod+] and outdents it with Mod+[', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await typeInto(content, '- a{Enter}b{Control>}]{/Control}');
			expect(composer.state.doc.firstChild?.childCount).toBe(1);
			await userEvent.keyboard('{Control>}[[{/Control}');
			expect(composer.state.doc.firstChild?.childCount).toBe(2);
		});
	});

	describe('paste', () => {
		it('keeps only the content of the schema', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await userEvent.click(content);
			pasteHTML(
				content,
				'<style>p{color:red}</style><script>window.__pasted = true</script>' +
					'<h1 style="color:red" class="title" onclick="alert(1)">Title</h1>' +
					'<p>A <a href="javascript:alert(1)">bad</a> and <a href="https://example.com" onmouseover="x()">good</a> link</p>' +
					'<table><tr><td>cell</td></tr></table><img src="data:image/png;base64,AAAA"><img src="https://example.com/a.png" alt="A">'
			);
			const html = content.innerHTML;
			expect(html).not.toContain('style');
			expect(html).not.toContain('script');
			expect(html).not.toContain('onclick');
			expect(html).not.toContain('onmouseover');
			expect(html).not.toContain('javascript:');
			expect(html).not.toContain('data:image');
			expect(html).not.toContain('<h1');
			expect(html).not.toContain('<table');
			expect((window as unknown as { __pasted?: boolean }).__pasted).toBeUndefined();
			expect(composer.text).toContain('Title');
			expect(composer.text).toContain('A bad and good link');
			expect(composer.text).toContain('cell');
			const links = [...content.querySelectorAll('a')].map((link) => link.getAttribute('href'));
			expect(links).toEqual(['https://example.com']);
			expect(content.querySelector('img:not(.ProseMirror-separator)')?.getAttribute('src')).toBe(
				'https://example.com/a.png'
			);
		});

		it('reads a word processor paste with its styles as marks', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await userEvent.click(content);
			// The shape of a paste from an online word processor: a bold wrapper that is not bold,
			// and spans with inline styles.
			pasteHTML(
				content,
				'<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1">' +
					'<p dir="ltr" style="line-height:1.38"><span style="font-size:11pt;font-family:Arial;font-weight:700">Bold</span>' +
					'<span style="font-weight:400"> plain </span><span style="font-style:italic">italic</span>' +
					'<span style="text-decoration:line-through">gone</span></p></b>'
			);
			expect(marksOf(composer.value)).toEqual([
				{ text: 'Bold', marks: ['bold'] },
				{ text: ' plain ', marks: [] },
				{ text: 'italic', marks: ['italic'] },
				{ text: 'gone', marks: ['strike'] }
			]);
			expect(content.innerHTML).not.toContain('font-family');
		});

		it('reads a desktop word processor paste and drops its markup', async () => {
			const { composer, content } = await setupComposer(ComposerTest);
			await userEvent.click(content);
			pasteHTML(
				content,
				'<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><style>.MsoNormal{margin:0}</style></head><body>' +
					'<!--StartFragment--><p class=MsoNormal><b><span style="mso-bidi-font-weight:normal">Strong</span></b>' +
					' <i>soft</i><o:p></o:p></p><!--[if !supportLists]--><span>·</span><!--[endif]-->' +
					'<![if !supportLists]><span>2.</span><![endif]><p class=MsoListParagraph>Item<o:p></o:p></p><!--EndFragment--></body></html>'
			);
			expect(composer.text).toContain('Strong soft');
			expect(composer.text).toContain('Item');
			expect(composer.text).not.toContain('·');
			expect(composer.text).not.toContain('2.');
			const html = content.innerHTML;
			expect(html).not.toContain('Mso');
			expect(html).not.toContain('o:p');
			expect(html).toContain('<strong>Strong</strong>');
			expect(html).toContain('<em>soft</em>');
		});

		it('cuts a paste to the space that maxLength leaves', async () => {
			const { composer, content } = await setupComposer(ComposerTest, {
				maxLength: 10,
				defaultValue: textDoc('Hello')
			});
			await userEvent.click(content);
			pasteHTML(content, '<p><strong>world and more</strong></p>', 'world and more');
			expect(composer.characterCount).toBeLessThanOrEqual(10);
			expect(composer.text.startsWith('Hello')).toBe(true);
			expect(composer.text.length).toBe(10);
		});

		it('keeps a paste that fits maxLength as it is', async () => {
			const { composer, content } = await setupComposer(ComposerTest, { maxLength: 100 });
			await userEvent.click(content);
			pasteHTML(content, '<p><strong>bold</strong></p>', 'bold');
			expect(marksOf(composer.value)).toEqual([{ text: 'bold', marks: ['bold'] }]);
		});
	});
});
