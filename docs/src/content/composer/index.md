---
title: Composer
description: A headless rich-text composer on ProseMirror, with a toolbar, Markdown shortcuts, image uploads, submit keys, a character limit and Markdown and HTML helpers.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import MarkdownDemo from './demos/markdown.svelte';
	import markdownSource from './demos/markdown.svelte?highlight';
	import api from './api.json';
</script>

# Composer

`Composer` is a headless rich-text editor for messages and comments. It has a toolbar with a roving focus, Markdown shortcuts, image uploads, submit keys and a character limit. It uses ProseMirror.

<Demo source={heroSource}><Hero /></Demo>

The upload in this demo is a fake. It takes about one second, and a file with "fail" in its name fails.

## Installation

The composer has its own entry point, `@human-kit/ui/composer`. The root entry of the library does not export it. An application that does not import the composer does not get ProseMirror.

```svelte
<script>
	import { Composer } from '@human-kit/ui/composer';
</script>
```

## Anatomy

`Composer.Root` holds the state. `Composer.Content` is the editable element. `Composer.Toolbar` holds the controls: `Composer.Toggle` for a format, `Composer.Button` for a command and `Composer.UploadTrigger` for the file picker. `Composer.Attachments` shows the uploads.

```svelte
<script>
	import { Composer } from '@human-kit/ui/composer';
</script>

<Composer.Root placeholder="Write a message" submitOn="enter" {upload} {onSubmit}>
	<Composer.Toolbar aria-label="Formatting">
		<Composer.Toggle mark="bold">Bold</Composer.Toggle>
		<Composer.Toggle node="bulletList">List</Composer.Toggle>
		<Composer.Button command="undo">Undo</Composer.Button>
		<Composer.UploadTrigger>Attach</Composer.UploadTrigger>
	</Composer.Toolbar>
	<Composer.Content aria-label="Message" />
	<Composer.Attachments>
		{#snippet children({ attachments, remove, retry })}
			{#each attachments as attachment (attachment.id)}
				<span>{attachment.name} {attachment.status}</span>
			{/each}
		{/snippet}
	</Composer.Attachments>
</Composer.Root>
```

## Value

The value is the JSON of a ProseMirror document. Give it with `bind:value`, or with `value` and `onValueChange`. Use `defaultValue` when the composer holds its own state.

```svelte
<Composer.Root bind:value>
	<Composer.Content aria-label="Message" />
</Composer.Root>
```

## Markdown and HTML

Two helpers convert the value. They are separate entry points, so the editor does not carry them.

- `@human-kit/ui/composer/markdown` has `toMarkdown` and `fromMarkdown`. It uses no ProseMirror and no Markdown library, and it runs on the server.
- `@human-kit/ui/composer/html` has `toHTML` and `fromHTML`. `toHTML` runs on the server. `fromHTML` needs a DOM.

The Markdown helper reads and writes the subset that the schema can hold. Other Markdown, such as a heading or a table, stays as text.

<Demo source={markdownSource}><MarkdownDemo /></Demo>

## Submit keys

`submitOn` sets the key that sends the message.

- `'enter'`: Enter sends. Shift+Enter starts a new paragraph, a new list item or a new line of code.
- `'mod+enter'`: Ctrl+Enter, or Cmd+Enter on a Mac, sends. Enter starts a new paragraph, and Shift+Enter adds a line break.
- `'none'` (the default): the editor keeps Enter.

The Enter that ends an input method composition never sends. `onSubmit` gets the value, the text, the attachments and the upload state. It does not clear the editor. Call `clear()` on the context after a send.

On a phone, the Enter key of the virtual keyboard also sends with `'enter'`. Use `'mod+enter'` or `'none'` on touch devices when a new line is more useful.

## Toolbar

The toolbar has one tab stop. The arrow keys move the focus between its controls, and the `Home` and `End` keys go to the first and the last control. A click on a control does not take the focus from the editor.

A toggle has `aria-pressed` and `data-active`. A control that does not apply at the selection has `aria-disabled="true"` and `data-disabled`. It stays in the toolbar, so the user can find it.

For a custom control, use the context. It has `isActive(name)`, `can(name)` and `run(name)` for the commands, and the editor state.

```svelte
<script>
	import { getComposerContext } from '@human-kit/ui/composer';

	const composer = getComposerContext();
</script>

<button onclick={() => composer.run('bold')} aria-pressed={composer.isActive('bold')}>Bold</button>
```

## Links

The composer has no link dialog. `composer.link` gives the link at the selection: `active`, `href`, `text`, `from`, `to` and `canSet`. Build a dialog with it, then call `setLink(href)` or `removeLink()`.

- On a selection, `setLink` links the selected text.
- In a link, `setLink` changes the URL of the link. Give `{ text }` to change its text too.
- Elsewhere, `setLink` inserts the text, or the URL, as a link.
- An unsafe URL, such as `javascript:`, does nothing, and `setLink` returns `false`.

## Attachments

Give `upload` to accept images from a paste, a drop or `Composer.UploadTrigger`. The function gets the file, an `onProgress` callback and an abort `signal`, and it returns the URL of the uploaded file.

```ts
async function upload(file: File, { onProgress, signal }: ComposerUploadOptions) {
	const response = await fetch('/upload', { method: 'POST', body: file, signal });
	onProgress(1);
	return (await response.json()).url;
}
```

- With `attachmentMode="attachments"` (the default), an image stays in the list of attachments. `onSubmit` gets it.
- With `attachmentMode="inline"`, the image goes into the text, where the user pasted or dropped it. A placeholder with `data-composer-upload-placeholder` marks the place during the upload.
- Each attachment has its `status`, `progress`, `url`, `previewUrl` and `error`. Its snippet gets `remove` and `retry`.
- A remove aborts the upload. The composer revokes each `blob:` preview URL when the upload ends, on remove and on destroy.
- `accept` sets the files that the composer takes. The default is `'image/*'`.

## Character limit

`maxLength` sets the maximum number of characters. The count includes one character for each break between blocks, as in a plain-text field. A change past the limit does not happen, and a paste is cut to fit. The context gives `characterCount` and `remaining`, and the root gets `data-limit-reached`.

## Schema

The default schema has paragraphs, hard breaks, quotes, code blocks, bullet lists, numbered lists and images. Its marks are link, bold, italic, strikethrough and code.

Use `createComposerSchema` to remove or add nodes and marks, then give the schema to the root.

```ts
import { createComposerSchema } from '@human-kit/ui/composer';

const schema = createComposerSchema({ exclude: ['image', 'codeBlock'] });
```

## Mentions

The composer has no mention feature yet. It has the extension points for a mention controller:

- `mentionNodeSpec` is an atomic inline node for a mention chip. Add it with `createComposerSchema({ nodes: { mention: mentionNodeSpec } })`.
- The `plugins` prop adds ProseMirror plugins before the plugins of the composer, so a mention list gets Enter and the arrow keys first.
- The context gives `textBeforeCaret()`, `caretRect()` and `replaceRange(from, to, content)`. A host adapter needs these three.

## Paste

A paste keeps only the nodes and marks of the schema. Styles, scripts, classes, unknown elements and unsafe URLs go. The bold, italic and strikethrough styles of a word processor become marks.

## Server rendering

On the server, `Composer.Content` writes the document in the same markup that the editor makes. On the client, the editor mounts on the same element, so the text does not move. Until then the text is read-only.

## Styles

The composer is headless. Give the empty paragraph its placeholder with CSS:

```css
[data-composer-content] p[data-placeholder]:first-child::before {
	content: attr(data-placeholder);
	float: left;
	height: 0;
	pointer-events: none;
}
```

## Accessibility

- `Composer.Content` has `role="textbox"` and `aria-multiline="true"`. Give it a name with `aria-label` or `aria-labelledby`.
- The placeholder goes to `aria-placeholder`, so a screen reader reads it.
- `Composer.Toolbar` has `role="toolbar"`. Give it a name with `aria-label` or `aria-labelledby`.
- A format change from a toggle or a shortcut key says "Bold on" or "Bold off" in a polite live region. `formatAnnouncement` changes the text.
- The Tab key leaves the editor. The composer does not bind Tab.

## Keyboard

| Key                              | Action                                         |
| -------------------------------- | ---------------------------------------------- |
| `Mod+B`, `Mod+I`, `Mod+E`        | Toggle bold, italic and code.                  |
| `Mod+Shift+X`                    | Toggle strikethrough.                          |
| `Mod+Shift+8`, `Mod+Shift+7`     | Toggle a bullet list and a numbered list.      |
| `Mod+Shift+9`                    | Toggle a quote.                                |
| `Mod+]`, `Mod+[`                 | Indent and outdent a list item.                |
| `Mod+Z`, `Mod+Shift+Z`, `Mod+Y`  | Undo and redo.                                 |
| `Backspace` after a shortcut     | Takes the Markdown shortcut back.              |

## API reference

<ApiReference api={api} />
