# Composer

## Description

`Composer` is a headless rich-text editor for messages and comments. It has its own editor engine, with no other package, and its own entry point, `@human-kit/ui/composer`. The root entry of the library does not export it, thus an application that does not import it does not get the editor.

The value is the document as JSON, in the format of ProseMirror. The helpers `@human-kit/ui/composer/markdown` and `@human-kit/ui/composer/html` convert it to Markdown and HTML, and back.

## Usage guidelines

- Wrap all parts in `Composer.Root`.
- Give `value` (with `bind:value` or `onValueChange`) or `defaultValue`. The value is the JSON of the document. A plain `$state` is correct for it.
- A new `value` object with the content that you gave last changes nothing. To put that content back over the text of the user, call `setValue` on the context, or write it to a `bind:value`.
- Give `Composer.Content` an accessible name with `aria-label` or `aria-labelledby`.
- Give `Composer.Toolbar` an accessible name with `aria-label` or `aria-labelledby`.
- Use `submitOn="enter"` for a chat box and `submitOn="mod+enter"` for a longer message. `onSubmit` does not clear the editor: call `clear()` on the context. A message with no text, no chip, no image and no attachment is not sent.
- With `submitOn="enter"`, the Enter key of an on-screen keyboard starts a new line, and your send button calls `submit()`. When you have no send button, set `hasSendButton={false}`: that key then sends too.
- The send key sends nothing while an attachment uploads or has failed, and it does not change the text. Show this state with `data-uploading` and `data-failed` on the root.
- Give `upload` to accept pasted, dropped and picked images. Use `attachmentMode` to put them into the text or into a list.
- A file that does not match `accept` is not taken. The composer announces it to screen readers. Use `onReject` to show a notice: it gets each file with the reason.
- Use the context (`getComposerContext()`, the `context` binding, or the argument of the root snippet) for a custom control, such as a link editor.
- Style the placeholder with `[data-composer-content] p[data-placeholder]::before { content: attr(data-placeholder) }`. Keep it on one line: a second line comes out of an empty editor. The Composer page has the CSS.

## Anatomy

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
		{#snippet children({ attachments, remove })}
			{#each attachments as attachment (attachment.id)}
				<span>{attachment.name}</span>
			{/each}
		{/snippet}
	</Composer.Attachments>
</Composer.Root>
```

- `Composer.Root`
- `Composer.Content`
- `Composer.Toolbar`
- `Composer.Toggle`
- `Composer.Button`
- `Composer.UploadTrigger`
- `Composer.Attachments`
- `Composer.Mention`

## Schema

The default schema has paragraphs, hard breaks, quotes, code blocks, bullet lists, numbered lists and images. Its marks are link, bold, italic, strikethrough and code. Code excludes the other marks.

`createComposerSchema({ exclude, nodes, marks })` removes nodes and marks, or adds them. Give the result to the `schema` prop of the root.

## Markdown shortcuts and keys

- `**text**`, `*text*`, `~~text~~` and `` `text` `` make bold, italic, strikethrough and code.
- `- ` or `* ` starts a bullet list, `1. ` starts a numbered list, `> ` starts a quote and three backticks start a code block.
- Backspace right after a shortcut takes it back.
- `Mod+B`, `Mod+I`, `Mod+E` and `Mod+Shift+X` toggle bold, italic, code and strikethrough.
- `Mod+Shift+8`, `Mod+Shift+7` and `Mod+Shift+9` toggle a bullet list, a numbered list and a quote.
- To go out of a code block, type two empty lines at its end and press the key for a new line one more time. One empty line stays in the code.
- On the last line of a code block at the end of the document, `ArrowDown` goes to a new paragraph after it. A press below that block does the same.
- In a code block with nothing before it, `Backspace` at its start makes it a paragraph.
- `Mod+]` and `Mod+[` indent and outdent a list item. `Mod+Z` undoes, and `Mod+Shift+Z` or `Mod+Y` redoes.

## Mentions

`Composer.Mention` connects the composer to `Mention.Root`. Put it in both roots, with a schema that has the mention node:

```svelte
<script>
	import { Mention } from '@human-kit/ui';
	import { Composer, createComposerSchema, mentionNodeSpec } from '@human-kit/ui/composer';

	const schema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });
</script>

<Mention.Root triggers={[{ char: '@', items: people }]}>
	<Composer.Root {schema} submitOn="enter">
		<Composer.Content aria-label="Message" />
		<Composer.Mention />
	</Composer.Root>
	<Mention.Popup>
		<Mention.List>
			{#snippet children(person)}
				<Mention.Item item={person}>{person.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
```

- A trigger opens the suggestions at the caret. The component reads the editor transactions, not `keydown`, thus a virtual keyboard works. During an IME composition, it reads no trigger.
- While the suggestions show, the arrow keys, `Enter`, `Tab` and `Escape` go to the list before the keys of the composer. `Enter` picks an option and does not send.
- A pick puts a `mention` node (`trigger`, `id`, `label`, `data`) and a space in place of the trigger and the query.
- A chip is atomic. One `Backspace` or `Delete` removes the whole chip, and the arrow keys move over it in one step. Copy and paste keep the chip and its data. A pick is its own step of the undo.
- A paste of plain text with the markup, such as `@[Ana](user:42)`, makes chips for the triggers of the root. Set `pasteMarkup={false}` to keep the text. The text can come from a different page, thus check the ids on your server.
- A chip is a `span` with `data-mention-token`, `data-trigger`, `data-id`, `data-label` and `contenteditable="false"`. Its text is the trigger and the label. The `chip` snippet replaces that text on the client.
- `toMarkdown` writes a chip in the markup of `Mention`, and `fromMarkdown` reads it for the `@` and `#` triggers. Use `mentionTriggers` for other triggers. `toHTML` writes the `span`, and `fromHTML` reads it.
- While the suggestions show, the content keeps `role="textbox"` and gets `aria-haspopup="listbox"`, `aria-controls` and `aria-activedescendant`. It has `aria-autocomplete="list"` while `Composer.Mention` is in it.

For a custom setup, `createMentionPlugin` makes the editor plugin, and `addPlugins` on the context adds it after the start.

## Accessibility

- `Composer.Content` has `role="textbox"` and `aria-multiline="true"`. The placeholder goes to `aria-placeholder`, so a screen reader reads it.
- `Composer.Toolbar` has `role="toolbar"`. The arrow keys move the focus, and `Home` and `End` go to the first and the last control.
- A toggle has `aria-pressed`. A control that does not apply has `aria-disabled="true"` and stays in the toolbar.
- A format change from a toggle or a key announces "Bold on" or "Bold off" in a polite live region.
- The Tab key leaves the editor. The composer does not bind Tab.

## Server rendering

On the server, `Composer.Content` writes the document in the markup that the editor makes. On the client, the editor mounts on the same element, thus the text does not move.

The server element is editable. The text that the user types before the editor mounts goes into the value as a change by the user. The caret or the selection stays where it is, and the focus stays. An input method composition that runs at that time ends, and its text stays.

## Notes

- Paste keeps only the nodes and marks of the schema. Styles, scripts, classes and unsafe URLs go.
- Each row of a pasted table becomes a paragraph, with the cells apart: `A1 | B1`. A clipboard with text and a picture of that text gives the text.
- A paste of one web or mail address over selected text of a block links that text. The address must have a protocol or start with `www.`.
- `maxLength` counts the text, with one character for each break between blocks. A paste that is too long is cut to fit.
- The composer revokes each `blob:` preview URL when its upload ends, on remove and on destroy.
