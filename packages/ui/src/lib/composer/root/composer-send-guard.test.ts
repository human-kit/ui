import { TextSelection } from '../../internal/editor/state/index.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { byTestId, imageFile, setupComposer, textDoc } from '../../test-utils/composer.js';
import { createComposerSchema, mentionNodeSpec } from '../core/schema.js';
import { fromHTML } from '../html.js';
import { fromMarkdown } from '../markdown.js';
import ComposerTest from './composer-test.svelte';
import type { ComposerUploadOptions } from './context.svelte.js';
import { mod } from '../../test-utils/keys.js';

type Pending = {
	file: File;
	options: ComposerUploadOptions;
	resolve: (url: string) => void;
	reject: (error: unknown) => void;
};

function fakeUpload() {
	const pending: Pending[] = [];
	const upload = vi.fn(
		(file: File, options: ComposerUploadOptions) =>
			new Promise<string>((resolve, reject) => {
				pending.push({ file, options, resolve, reject });
			})
	);
	return { upload, pending };
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Composer: sending with attachments', () => {
	it('does not send while an upload runs, and sends when it ends', async () => {
		const { upload, pending } = fakeUpload();
		const onSubmit = vi.fn();
		const { composer, content } = await setupComposer(ComposerTest, {
			upload,
			onSubmit,
			submitOn: 'enter',
			defaultValue: textDoc('Look')
		});
		composer.uploadFiles([imageFile()]);
		await expect.poll(() => pending.length).toBe(1);
		await userEvent.click(content);
		await userEvent.keyboard('{Enter}');
		expect(onSubmit).not.toHaveBeenCalled();
		expect(composer.submit()).toBe(false);
		expect(composer.attachments).toHaveLength(1);
		expect(byTestId('root').hasAttribute('data-uploading')).toBe(true);

		pending[0].resolve('https://cdn.example.com/photo.png');
		await expect.poll(() => composer.uploading).toBe(false);
		expect(composer.submit()).toBe(true);
		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(onSubmit.mock.calls[0][0].attachments[0].status).toBe('done');
	});

	it('does not send a failed attachment, says so, and sends after a retry or a remove', async () => {
		const { upload, pending } = fakeUpload();
		const onSubmit = vi.fn();
		const { composer } = await setupComposer(ComposerTest, { upload, onSubmit });
		composer.uploadFiles([imageFile('a.png'), imageFile('b.png')]);
		await expect.poll(() => pending.length).toBe(2);
		pending[0].reject(new Error('Network'));
		pending[1].resolve('https://cdn.example.com/b.png');
		await expect.poll(() => composer.attachments[0].status).toBe('error');
		expect(composer.uploading).toBe(false);
		expect(composer.failed).toBe(true);
		expect(byTestId('root').hasAttribute('data-failed')).toBe(true);
		expect(composer.submit()).toBe(false);
		expect(onSubmit).not.toHaveBeenCalled();

		composer.retryAttachment(composer.attachments[0].id);
		expect(composer.failed).toBe(false);
		await expect.poll(() => pending.length).toBe(3);
		pending[2].resolve('https://cdn.example.com/a.png');
		await expect.poll(() => composer.attachments[0].status).toBe('done');
		expect(composer.submit()).toBe(true);

		composer.uploadFiles([imageFile('c.png')]);
		await expect.poll(() => pending.length).toBe(4);
		pending[3].reject(new Error('Network'));
		await expect.poll(() => composer.failed).toBe(true);
		expect(composer.submit()).toBe(false);
		composer.removeAttachment(composer.attachments[2].id);
		expect(composer.failed).toBe(false);
		expect(composer.submit()).toBe(true);
		expect(onSubmit).toHaveBeenCalledTimes(2);
	});
});

describe('Composer: the send key while an attachment stops the send', () => {
	const paragraph = { type: 'paragraph', content: [{ type: 'text', text: 'msg' }] };
	const list = (...items: object[]) => ({
		type: 'bulletList',
		content: items.map((item) => ({ type: 'listItem', content: [item] }))
	});
	const code = (text: string) => ({ type: 'codeBlock', content: [{ type: 'text', text }] });
	const empty = { type: 'paragraph' };
	const blocks = [
		{ name: 'text', before: [paragraph], after: [paragraph, empty] },
		{ name: 'a list', before: [list(paragraph)], after: [list(paragraph, empty)] },
		{ name: 'a code block', before: [code('msg')], after: [code('msg\n')] }
	];
	const modes = [
		{ submitOn: 'enter', send: '{Enter}', newBlock: '{Shift>}{Enter}{/Shift}' },
		{ submitOn: 'mod+enter', send: mod('{Enter}'), newBlock: '{Enter}' }
	] as const;
	const cases = modes.flatMap((mode) =>
		(['uploading', 'failed'] as const).flatMap((state) =>
			blocks.map((block) => ({ ...mode, ...block, state }))
		)
	);

	it.each(cases)(
		'$submitOn, $state, in $name: changes nothing, and the new block key works',
		async ({ submitOn, send, newBlock, state, before, after }) => {
			const { upload, pending } = fakeUpload();
			const onSubmit = vi.fn();
			const onValueChange = vi.fn();
			const { composer, content } = await setupComposer(ComposerTest, {
				upload,
				onSubmit,
				onValueChange,
				submitOn,
				defaultValue: { type: 'doc', content: before }
			});
			composer.uploadFiles([imageFile()]);
			await expect.poll(() => pending.length).toBe(1);
			if (state === 'failed') pending[0].reject(new Error('Network'));
			await expect.poll(() => composer[state]).toBe(true);

			await userEvent.click(content);
			composer.view?.dispatch(
				composer.state.tr.setSelection(TextSelection.atEnd(composer.state.doc))
			);
			await userEvent.keyboard(send);
			expect(onSubmit).not.toHaveBeenCalled();
			expect(onValueChange).not.toHaveBeenCalled();
			expect(composer.value).toMatchObject({ type: 'doc', content: before });

			await userEvent.keyboard(newBlock);
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composer.value).toMatchObject({ type: 'doc', content: after });

			// Without the attachment, the same key sends.
			composer.removeAttachment(composer.attachments[0].id);
			await userEvent.keyboard(send);
			expect(onSubmit).toHaveBeenCalledTimes(1);
		}
	);

	it.each([
		['enter', '{Enter}', '{Shift>}{Enter}{/Shift}'],
		['mod+enter', mod('{Enter}'), '{Enter}']
	] as const)(
		"takes the key of an empty message with '%s', and sends nothing",
		async (submitOn, send, newBlock) => {
			const onSubmit = vi.fn();
			const { composer, content } = await setupComposer(ComposerTest, { onSubmit, submitOn });
			await userEvent.click(content);
			await userEvent.keyboard(send);
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composer.state.doc.childCount).toBe(1);

			// Spaces and line breaks only. The send key adds no line of its own.
			await userEvent.keyboard(`  ${newBlock} `);
			await userEvent.keyboard(send);
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composer.text).toBe('  \n ');

			await userEvent.keyboard('a');
			await userEvent.keyboard(send);
			expect(onSubmit).toHaveBeenCalledTimes(1);
			expect(onSubmit.mock.calls[0][0]).toMatchObject({ text: '  \n a', isEmpty: false });
			expect(composer.state.doc.childCount).toBe(2);
		}
	);
});

describe('Composer: isEmpty', () => {
	const mentionSchema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });
	const empty = (text: string, extra = {}) =>
		setupComposer(ComposerTest, { defaultValue: textDoc(text), ...extra });

	it('is true for spaces, empty lines and line breaks only', async () => {
		expect((await empty('   ')).composer.isEmpty).toBe(true);
		const lines = {
			type: 'doc',
			content: [
				{ type: 'paragraph', content: [{ type: 'text', text: ' ' }] },
				{ type: 'paragraph' },
				{ type: 'paragraph', content: [{ type: 'hardBreak' }] }
			]
		};
		const { composer } = await setupComposer(ComposerTest, { defaultValue: lines });
		expect(composer.isEmpty).toBe(true);
		expect(byTestId('root').hasAttribute('data-empty')).toBe(true);
	});

	it('is false for text, a mention and an attachment', async () => {
		expect((await empty(' a ')).composer.isEmpty).toBe(false);
		const mention = {
			type: 'doc',
			content: [
				{
					type: 'paragraph',
					content: [
						{ type: 'mention', attrs: { trigger: '@', id: 'u:1', label: 'Ana', data: null } }
					]
				}
			]
		};
		const withMention = await setupComposer(ComposerTest, {
			schema: mentionSchema,
			defaultValue: mention
		});
		expect(withMention.composer.isEmpty).toBe(false);

		const { upload, pending } = fakeUpload();
		const { composer } = await setupComposer(ComposerTest, { upload });
		expect(composer.isEmpty).toBe(true);
		composer.uploadFiles([imageFile()]);
		await expect.poll(() => pending.length).toBe(1);
		expect(composer.isEmpty).toBe(false);
		composer.removeAttachment(composer.attachments[0].id);
		expect(composer.isEmpty).toBe(true);
	});

	it('sends a file, a chip and an image with no text', async () => {
		const inline = (type: string, attrs: object) => ({
			type: 'doc',
			content: [{ type: 'paragraph', content: [{ type, attrs }] }]
		});
		const onSubmit = vi.fn();
		const upload = async () => 'https://cdn.example.com/photo.png';
		const withFile = await setupComposer(ComposerTest, { upload, onSubmit });
		withFile.composer.uploadFiles([imageFile()]);
		await expect.poll(() => withFile.composer.attachments[0].status).toBe('done');
		expect(withFile.composer.submit()).toBe(true);

		const chip = inline('mention', { trigger: '@', id: 'u:1', label: 'Ana', data: null });
		const image = inline('image', { src: 'https://example.com/a.png', alt: '', title: null });
		for (const defaultValue of [chip, image]) {
			const schema = mentionSchema;
			const { composer } = await setupComposer(ComposerTest, { schema, defaultValue, onSubmit });
			expect(composer.submit()).toBe(true);
		}
		expect(onSubmit).toHaveBeenCalledTimes(3);
		expect(onSubmit.mock.calls.map(([detail]) => detail.isEmpty)).toEqual([false, false, false]);
	});

	it('does not send a blank message, and clear() still removes the blanks', async () => {
		const onSubmit = vi.fn();
		const { composer } = await setupComposer(ComposerTest, {
			defaultValue: textDoc('  '),
			onSubmit
		});
		expect(composer.submit()).toBe(false);
		expect(onSubmit).not.toHaveBeenCalled();
		composer.dispatch(composer.state.tr.setSelection(TextSelection.atStart(composer.state.doc)));
		composer.clear();
		expect(composer.text).toBe('');
	});
});

describe('Composer: drop on the root', () => {
	function dropEvent(type: 'drop' | 'dragover', files: File[], at?: HTMLElement) {
		const data = new DataTransfer();
		for (const file of files) data.items.add(file);
		const rect = at?.getBoundingClientRect();
		return new DragEvent(type, {
			dataTransfer: data,
			clientX: rect ? rect.left + 2 : 0,
			clientY: rect ? rect.top + 2 : 0,
			bubbles: true,
			cancelable: true
		});
	}

	it('takes files that fall outside the editor, such as on the toolbar', async () => {
		const { upload, pending } = fakeUpload();
		const { composer } = await setupComposer(ComposerTest, { upload });
		const toolbar = byTestId('toolbar');
		const over = dropEvent('dragover', [imageFile('over.png')]);
		toolbar.dispatchEvent(over);
		expect(over.defaultPrevented).toBe(true);
		const drop = dropEvent('drop', [imageFile('dropped.png')]);
		toolbar.dispatchEvent(drop);
		await expect.poll(() => pending.length).toBe(1);
		expect(pending[0].file.name).toBe('dropped.png');
		expect(composer.attachments).toHaveLength(1);
		expect(drop.defaultPrevented).toBe(true);
	});

	it('handles a drop on the editor once', async () => {
		const { upload, pending } = fakeUpload();
		const { composer, content } = await setupComposer(ComposerTest, { upload });
		content.dispatchEvent(dropEvent('drop', [imageFile('once.png')], content));
		await expect.poll(() => pending.length).toBe(1);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(pending).toHaveLength(1);
		expect(composer.attachments).toHaveLength(1);
	});

	it('keeps the browser from opening a file that falls on a composer that cannot take it', async () => {
		const { upload, pending } = fakeUpload();
		for (const props of [{ upload, disabled: true }, { upload, readonly: true }, {}]) {
			const { screen } = await setupComposer(ComposerTest, props);
			const drop = dropEvent('drop', [imageFile('x.png')]);
			byTestId('toolbar').dispatchEvent(drop);
			expect(drop.defaultPrevented).toBe(true);
			await screen.unmount();
		}
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(pending).toHaveLength(0);
	});

	it('leaves a drag with no files alone', async () => {
		const { upload } = fakeUpload();
		await setupComposer(ComposerTest, { upload });
		const data = new DataTransfer();
		data.setData('text/plain', 'hello');
		const toolbar = byTestId('toolbar');
		const over = new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true });
		const drop = new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true });
		toolbar.dispatchEvent(over);
		toolbar.dispatchEvent(drop);
		expect(over.defaultPrevented).toBe(false);
		expect(drop.defaultPrevented).toBe(false);
	});
});

describe('Composer: setLink with an address', () => {
	async function link(href: string) {
		const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('docs') });
		composer.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 1, 5))
		);
		const ok = composer.setLink(href);
		return { ok, href: composer.link.href };
	}

	it('adds https:// to a text that clearly is a domain', async () => {
		for (const [input, expected] of [
			['human-kit.com', 'https://human-kit.com'],
			['  www.human-kit.com/docs?a=1#x ', 'https://www.human-kit.com/docs?a=1#x'],
			['docs.human-kit.dev:8080/a', 'https://docs.human-kit.dev:8080/a'],
			['human-kit.com.ar', 'https://human-kit.com.ar'],
			['clinica.ar', 'https://clinica.ar'],
			['hospital.es', 'https://hospital.es'],
			['example.de:8080/a', 'https://example.de:8080/a'],
			['tienda.shop?a=1', 'https://tienda.shop?a=1'],
			['cl\u00ednica.com.ar/turnos', 'https://cl\u00ednica.com.ar/turnos'],
			['cli\u0301nica.ar', 'https://cli\u0301nica.ar'],
			['xn--clnica-5va.xn--p1ai', 'https://xn--clnica-5va.xn--p1ai'],
			// Country codes that are also extensions: with no file of this kind in mind, a site.
			['bun.sh', 'https://bun.sh'],
			['docs.rs', 'https://docs.rs'],
			['allegro.pl', 'https://allegro.pl'],
			// A file has no path after its name.
			['obsidian.md/download', 'https://obsidian.md/download']
		]) {
			expect(await link(input)).toEqual({ ok: true, href: expected });
		}
	});

	it('adds mailto: to an email address alone', async () => {
		for (const input of ['ana@example.com', ' ana.p+x@cl\u00ednica.com.ar ']) {
			expect(await link(input)).toEqual({ ok: true, href: `mailto:${input.trim()}` });
		}
	});

	it('inserts an email address as typed, and links it to mailto:', async () => {
		const { composer } = await setupComposer(ComposerTest);
		expect(composer.setLink('ana@clinica.ar')).toBe(true);
		expect(composer.text).toBe('ana@clinica.ar');
		composer.dispatch(composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 2)));
		expect(composer.link.href).toBe('mailto:ana@clinica.ar');
	});

	it('keeps relative paths, anchors, queries, mailto:, tel: and existing schemes as they are', async () => {
		for (const input of [
			'/docs/page',
			'./readme.md',
			'docs/readme.md',
			'readme.md',
			'report.pdf',
			'README.MD',
			'index.html?a=1',
			'readme.md#install',
			'main.py',
			'vite.config.ts',
			'jquery.min.js',
			'logo@2x.png',
			'../clinica.ar',
			'./clinica.ar',
			'//clinica.ar',
			'/to/ana@example.com',
			'v1.2',
			'e.g',
			'clinica',
			'#section',
			'?a=1',
			'mailto:ana@example.com',
			'tel:+5712345',
			'http://example.com',
			'https://example.com/a',
			'HTTPS://EXAMPLE.COM'
		]) {
			expect(await link(input)).toEqual({ ok: true, href: input });
		}
	});

	it('does not change a link that a document, HTML or markdown has', async () => {
		const linked = (href: string) => ({
			type: 'doc',
			content: [
				{
					type: 'paragraph',
					content: [{ type: 'text', text: 'docs', marks: [{ type: 'link', attrs: { href } }] }]
				}
			]
		});
		for (const href of ['clinica.ar', 'ana@example.com', 'human-kit.com']) {
			for (const value of [
				linked(href),
				fromHTML(`<p><a href="${href}">docs</a></p>`),
				fromMarkdown(`[docs](${href})`)
			]) {
				expect(JSON.stringify(value)).toContain(`"href":"${href}"`);
				const { composer, screen } = await setupComposer(ComposerTest, { defaultValue: value });
				composer.dispatch(
					composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 2))
				);
				expect(composer.link.href).toBe(href);
				screen.unmount();
			}
		}
	});

	it('still rejects unsafe schemes', async () => {
		for (const input of [
			'javascript:alert(1)',
			'JavaScript:alert(1)',
			' java\tscript:alert(1)',
			'data:text/html,<script>alert(1)</script>',
			'vbscript:msgbox(1)',
			'javascript:alert(1)//example.com',
			// A file and a line, as `readme.md:12`, stays refused.
			'readme.md:12'
		]) {
			expect(await link(input)).toEqual({ ok: false, href: null });
		}
	});
});
