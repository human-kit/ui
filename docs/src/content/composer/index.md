---
title: Composer
description: A headless rich-text composer with its own editor engine, a toolbar, Markdown shortcuts, image uploads, submit keys, a character limit and Markdown and HTML helpers.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import InlineImages from './demos/inline-images.svelte';
	import inlineImagesSource from './demos/inline-images.svelte?highlight';
	import MarkdownDemo from './demos/markdown.svelte';
	import markdownSource from './demos/markdown.svelte?highlight';
	import MentionsDemo from './demos/mentions.svelte';
	import mentionsSource from './demos/mentions.svelte?highlight';
	import api from './api.json';
</script>

# Composer

`Composer` is a headless rich-text editor for messages and comments. It has a toolbar with a roving focus, Markdown shortcuts, image uploads, submit keys and a character limit. It has its own editor engine, thus it adds no other package to your application.

<Demo source={heroSource}><Hero /></Demo>

The upload in this demo is a fake. It takes about one second, and a file with "fail" in its name fails.

The tools stay on one line. When they do not fit, the line scrolls sideways. A tap on a tool does not close the keyboard of a phone. The counter shows only for the last 50 characters.

## Installation

The composer has its own entry point, `@human-kit/ui/composer`. The root entry of the library does not export it. An application that does not import the composer does not get the editor.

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

The value is the document as JSON, in the format of ProseMirror. Give it with `bind:value`, or with `value` and `onValueChange`. Use `defaultValue` when the composer holds its own state.

The value can be a plain `$state`. You do not need `$state.raw`. The composer knows its own value when it comes back through the binding, so typing does not parse the document again. A new value from the parent goes into the editor, and a value with the same document changes nothing.

```svelte
<Composer.Root bind:value>
	<Composer.Content aria-label="Message" />
</Composer.Root>
```

## Markdown and HTML

Two helpers convert the value. They are separate entry points, so the editor does not carry them.

- `@human-kit/ui/composer/markdown` has `toMarkdown` and `fromMarkdown`. It uses no editor code and no Markdown library, and it runs on the server.
- `@human-kit/ui/composer/html` has `toHTML` and `fromHTML`. `toHTML` runs on the server. `fromHTML` needs a DOM.

The Markdown helper reads and writes the subset that the schema can hold. Other Markdown, such as a heading or a table, stays as text.

<Demo source={markdownSource}><MarkdownDemo /></Demo>

## Submit keys

`submitOn` sets the key that sends the message.

- `'enter'`: Enter sends. Shift+Enter starts a new paragraph, a new list item or a new line of code.
- `'mod+enter'`: Ctrl+Enter, or Cmd+Enter on a Mac, sends. Enter starts a new paragraph, and Shift+Enter adds a line break.
- `'none'` (the default): the editor keeps Enter.

The Enter that ends an input method composition never sends. `onSubmit` gets the value, the text, the attachments and the upload state. It does not clear the editor. Call `clear()` on the context after a send.

The composer does not send an empty message, or a message of spaces and line breaks only. The send key then changes nothing. A message with a chip, an image or an attachment and no text is sent.

The composer does not send while an attachment uploads or has failed, because the file would be lost. `submit()` returns `false`, and `composer.uploading` and `composer.failed` tell why: use them to disable a send button and to show the reason. A retry or a remove lets the message go. Use `isEmpty` to disable the send button for a message with no text, no chip, no image and no attachment.

### Enter on a phone

An on-screen keyboard has no Shift+Enter that a page can see. Thus, with `submitOn="enter"`, its Enter key starts a new line, and your send button calls `submit()`. Enter on a real keyboard still sends, also when the keyboard is connected to a phone or a tablet. You do not write code for this.

When your application has no send button, set `hasSendButton={false}`. The Enter key of the on-screen keyboard then sends, because the user has no other way to send.

```svelte
<Composer.Root submitOn="enter" hasSendButton={false} {onSubmit}>
```

The key shows what it does: `Composer.Content` sets `enterkeyhint` to `enter` or to `send`. Your own `enterkeyhint` wins.

The browser does not say which keyboard a key comes from, thus the composer finds it out. In doubt, Enter starts a new line and does not send. This occurs with a real keyboard:

- on a phone or a tablet with Android, until the user types a letter with it;
- on iOS in an `iframe`;
- when an on-screen keyboard covers the page at the same time.

A placeholder such as "Press Enter to send" is wrong on a phone. Put this text where only the users of a real keyboard see it, or do not use it.

## Toolbar

The toolbar has one tab stop. The arrow keys move the focus between its controls, and the `Home` and `End` keys go to the first and the last control. In a right-to-left page, the left arrow goes to the next control. A click on a control does not take the focus from the editor.

A toggle has `aria-pressed` and `data-active`. A control that does not apply at the selection has `aria-disabled="true"` and `data-disabled`. It stays in the toolbar, so the user can find it.

`Composer.Button` and `Composer.UploadTrigger` also work outside the toolbar. There, each one is a tab stop of its own. Use a `Composer.Button` to send the message, because a press on it keeps the focus in the editor:

```svelte
<Composer.Button aria-label="Send" onPress={(composer) => composer.submit()}>Send</Composer.Button>
```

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
- On a selection over blocks, such as `Mod+A` on the whole document, `setLink` links the text in each block. Images, chips and code do not get the link.
- In a link, `setLink` changes the URL of the link. Give `{ text }` to change its text too.
- Elsewhere, `setLink` inserts the text, or the URL, as a link.
- A text that starts with a host, such as `clinica.ar` or `example.de/docs`, gets `https://`. An email address alone gets `mailto:`.
- A relative path, an anchor, a query, a file name such as `readme.md` and a URL with a protocol stay as they are. Write `./` before a relative path that starts as a host does.
- This rule is for `setLink` only. A paste and a link in HTML or Markdown do not use it.
- An unsafe URL, such as `javascript:`, does nothing, and `setLink` returns `false`.

`<Composer.Button command="unlink">` removes the link. The first demo shows it only when `composer.link.active` is true.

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
- A file that falls on the composer, outside the editor, is taken too. The browser does not open it.
- A remove aborts the upload. The composer revokes each `blob:` preview URL when the upload ends, on remove and on destroy.
- `accept` sets the files that the composer takes. The default is `'image/*'`.

The switch in this demo changes `attachmentMode`:

<Demo source={inlineImagesSource}><InlineImages /></Demo>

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

`Composer.Mention` connects the composer to a [`Mention.Root`](/docs/mention). A trigger opens the suggestions at the caret, and a pick puts an atomic chip in the text. Each trigger has its own source, and an async source shows the loading and empty states of `Mention`.

<Demo source={mentionsSource}><MentionsDemo /></Demo>

Add the mention node to the schema. Then put `Composer.Mention` in both roots, and `Mention.Popup` in `Mention.Root`:

```svelte
<script>
	import { Mention } from '@human-kit/ui';
	import { Composer, createComposerSchema, mentionNodeSpec } from '@human-kit/ui/composer';

	const schema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });
</script>

<Mention.Root
	triggers={[
		{ char: '@', items: people },
		{ char: '#', items: searchTopics }
	]}
>
	<Composer.Root {schema} submitOn="enter" {onSubmit}>
		<Composer.Content aria-label="Message" />
		<Composer.Mention />
	</Composer.Root>
	<Mention.Popup>
		<Mention.Loading>Searching…</Mention.Loading>
		<Mention.Empty />
		<Mention.List aria-label="Suggestions">
			{#snippet children(item)}
				<Mention.Item {item}>{item.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
```

### Keys and input

- While the suggestions show, the arrow keys, `Enter`, `Tab` and `Escape` go to the list first. `Enter` picks an option and does not send the message. `Shift+Enter` starts a new line, as without the list.
- The component reads each editor transaction, not `keydown`. Thus a virtual keyboard on a phone also opens the suggestions.
- During an IME composition, the component reads no trigger and uses no key. It reads the text again when the composition ends.

### Chips

A pick puts a `mention` node in place of the trigger and the query, and a space after it. The node has `trigger`, `id`, `label` and `data`.

- A chip is atomic. One `Backspace` or `Delete` removes the whole chip, and the arrow keys move the caret over it in one step.
- Copy and paste keep the chip and its data.
- A pick is its own step of the undo. After a `Backspace` on a chip, an undo gives the chip back.
- A paste of plain text with the markup of `Mention`, such as `@[Ana](user:42)`, makes chips. Only the triggers of the root count. Set `pasteMarkup={false}` to keep the text. The text can come from a different page, thus check the ids on your server.

A chip is a `span` with `data-mention-token`, `data-trigger`, `data-id`, `data-label` and `contenteditable="false"`. Its text is the trigger and the label, thus a screen reader reads `@Ana Gómez`. Style it with the data attributes:

```css
[data-composer-content] [data-mention-token] {
	padding: 0 0.25rem;
	background: var(--color-neutral-100);
}
[data-composer-content] [data-mention-token][data-trigger='#'] {
	background: var(--color-neutral-200);
}
```

The `chip` snippet renders custom content in each chip on the client. The server always writes the trigger and the label, so keep the same text in the snippet.

```svelte
<Composer.Mention>
	{#snippet chip(token)}
		<img src={avatars[token.id]} alt="" />{token.trigger}{token.label}
	{/snippet}
</Composer.Mention>
```

### Value

The JSON value keeps each chip as a node, with its data. The helpers convert a chip too:

- `toMarkdown` writes the markup of `Mention`: `@[Ana Gómez](user:42)`. It does not write `data`.
- `fromMarkdown` reads the markup for the `@` and `#` triggers. Give `mentionTriggers` for other triggers.
- `toHTML` writes the `span` with its data attributes, and `fromHTML` reads it. An id from HTML is a string.

### Accessibility

While the suggestions show, the content keeps `role="textbox"`. It gets `aria-haspopup="listbox"`, `aria-controls` with the id of the list, and `aria-activedescendant` with the id of the active option. It has `aria-autocomplete="list"` while `Composer.Mention` is in it. The DOM focus stays in the editor.

## Paste

A paste keeps only the nodes and marks of the schema. Styles, scripts, classes, unknown elements and unsafe URLs go. The bold, italic and strikethrough styles of a word processor become marks.

A paste of one address over selected text of a block links that text, without the spaces at its ends. The address must have a protocol, such as `https://` or `mailto:`, or start with `www.`. Other text, such as `socket.io`, replaces the selection. A copied link with other words replaces the selection. A plugin of your application gets the paste before this rule.

HTML that keeps its newlines, with `white-space: pre-wrap`, gives line breaks. One newline at the start and at the end of a block, and the indentation between tags, are not line breaks.

The default schema has no tables. Each row of a pasted table or of pasted spreadsheet cells becomes a paragraph, with the cells apart: `A1 | B1`. A row with a list or another block in a cell gives one block for each cell. When the clipboard has text and a picture of that text, the text goes in and the picture does not. `fromHTML` reads a table in the same way.

## Server rendering

On the server, `Composer.Content` writes the document in the same markup that the editor makes. On the client, the editor mounts on the same element, so the text does not move.

The server element is editable, so the user can type and select before the script loads. When the editor mounts, it keeps that work:

- The text goes into the value as a change by the user, and undo removes it.
- The caret or the selection stays where it is, and the focus stays in the editor.
- An input method composition that runs at that time ends, and its text stays.
- The nodes that the user did not change stay as they are.

A read-only or disabled composer is not editable on the server, but it keeps a selection that the user made to copy the text. A composer that you load later on the client has no server element: until it loads, nothing keeps the keys. Render it on the server to keep them.

## Styles

The composer is headless. Give the empty paragraph its placeholder with CSS:

```css
[data-composer-content] p[data-placeholder]:first-child::before {
	content: attr(data-placeholder);
	float: inline-start;
	width: 100%;
	height: 1lh;
	margin-bottom: -1lh;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	pointer-events: none;
}
```

The text stays on one line, as in a native field, and a long one ends with an ellipsis. Without these rules, its second line goes past the border of the editor on a phone.

### Long messages

A composer with no limit grows with its text. Give `Composer.Content` a maximum height and its own scroll. The text then scrolls inside, and the caret stays visible:

```css
[data-composer-content] {
	max-height: min(16rem, 40dvh);
	overflow-y: auto;
}
```

The part with `dvh` makes the limit smaller on a low screen. On iOS, and on Android by default, `dvh` does not change when the on-screen keyboard opens. On Android, `interactive-widget=resizes-content` in the viewport `meta` tag makes it change.

The composer also keeps its own end visible, such as a line of tools below the text. When the user types, pastes or opens the on-screen keyboard, the page scrolls down by the smallest distance that shows it. It does not move when all is visible, or when the user scrolls away. When the caret and the end do not both fit, the caret stays. Put your tools inside `Composer.Root`: the composer does not know the elements outside it.

## Accessibility

- `Composer.Content` has `role="textbox"` and `aria-multiline="true"`. Give it a name with `aria-label` or `aria-labelledby`.
- The placeholder goes to `aria-placeholder`, so a screen reader reads it.
- `Composer.Toolbar` has `role="toolbar"`. Give it a name with `aria-label` or `aria-labelledby`.
- A format change from a toggle or a shortcut key says "Bold on" or "Bold off" in a polite live region. `formatAnnouncement` changes the text.
- The Tab key leaves the editor. The composer does not bind Tab.

## Keyboard

| Key                             | Action                                        |
| ------------------------------- | --------------------------------------------- |
| `Mod+B`, `Mod+I`, `Mod+E`       | Toggle bold, italic and code.                 |
| `Mod+Shift+X`                   | Toggle strikethrough.                         |
| `Mod+Shift+8`, `Mod+Shift+7`    | Toggle a bullet list and a numbered list.     |
| `Mod+Shift+9`                   | Toggle a quote.                               |
| `Mod+]`, `Mod+[`                | Indent and outdent a list item.               |
| `Mod+Z`, `Mod+Shift+Z`, `Mod+Y` | Undo and redo.                                |
| `Backspace` after a shortcut    | Takes the Markdown shortcut back.             |
| `ArrowDown` in a code block     | At the end of the document, adds a paragraph. |

## API reference

<ApiReference api={api} />
