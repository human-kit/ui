---
title: Mention
description: Suggestions at a trigger character in a text field — @people, #topics, /commands — with async sources, a stable value markup, a highlight layer, and a host adapter for rich text editors.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import InputDemo from './demos/input.svelte';
	import inputSource from './demos/input.svelte?highlight';
	import TextareaDemo from './demos/textarea.svelte';
	import textareaSource from './demos/textarea.svelte?highlight';
	import AsyncDemo from './demos/async.svelte';
	import asyncSource from './demos/async.svelte?highlight';
	import api from './api.json';
</script>

# Mention

When the user types a trigger, for example `@` or `#`, a list of suggestions opens at the caret. The user picks an option, and the component puts a token in the text. The keyboard moves through the list, and the DOM focus stays in the field.

<Demo source={inputSource}><InputDemo /></Demo>

## Anatomy

```svelte
<script>
	import { Mention } from '@human-kit/ui';
</script>

<Mention.Root triggers={[{ char: '@', items: people }]}>
	<Mention.Textarea aria-label="Message" bind:value />
	<Mention.Highlight />
	<Mention.Popup>
		<Mention.Loading />
		<Mention.Empty />
		<Mention.List>
			{#snippet children(person)}
				<Mention.Item item={person}>{person.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
```

## Triggers

Each trigger has a string, its rules and its suggestions. A field can have more than one trigger. Each trigger can have a different source.

```svelte
<Mention.Root
	triggers={[
		{ char: '@', items: people },
		{ char: '#', items: topics, maxLength: 20 },
		{ char: '/', items: commands, boundary: (char) => char === '\n' }
	]}
/>
```

The component finds a trigger with these rules:

- The trigger is at the start of the text, or after a space or a punctuation mark. Thus `mail@example.com` does not open the suggestions. Set `boundary` to change the rule.
- The query is the text between the trigger and the caret. It ends at a space, at a line break, or after `maxLength` characters. The default length is 32.
- Set `allowSpaces` for a query with spaces, for example a full name.
- When two triggers match, the one nearest to the caret wins.

The component reads the text on each `input` event, not on `keydown`. Thus a virtual keyboard that sends no key codes also opens the suggestions. During an IME composition, the component reads no trigger and uses no key. It reads the text again when the composition ends.

`bind:open` and `onQueryChange` on `Mention.Root` give the current trigger and query.

## Value

In a native field, a token is plain text, for example `@Ana Gómez`. The component keeps the range of each token in the text. It writes the value with a markup, the trigger first:

```text
Ask @[Ana Gómez](user:42) about #[release](topic:release)
```

The markup is stable. The same tokens always give the same string. `serializeMentions` and `parseMentions` are the pure functions behind it:

```ts
import { parseMentions, serializeMentions } from '@human-kit/ui';

const segments = parseMentions('Hi @[Ana Gómez](user:42)!');
// ['Hi ', { trigger: '@', id: 'user:42', label: 'Ana Gómez' }, '!']
serializeMentions(segments); // 'Hi @[Ana Gómez](user:42)!'
```

A backslash escapes `[` and `]` in a label, and `(` and `)` in an id. In plain text, the component escapes only a trigger that comes before `[`. Thus typed text never reads as a token. An id always comes back from a parse as a string.

For a different markup, give `serialize` and `parse` together to the field. `getTokenText` changes the text of a token in the field.

In a native field, the undo and redo of the browser bring back the tokens with their text. A copy or cut and a paste keep them between mention fields. These limits apply:

- The history of the component has a limit. After very many edits, an undo gives back the text of an old token, but not its id.
- The clipboard can hold data from a different page, and the component cannot check an id there. Check the ids on your server.

## Textarea and highlight

A textarea cannot style a part of its text. `Mention.Highlight` makes a copy of the text with a `span` around each token, and it follows the scroll of the field. Put it behind a transparent field, in the same place. It copies the font, the padding and the wrap of the field.

The `atomicDelete` prop of this field is on. The first `Backspace` at the end of a token selects the whole token, and the next one deletes it.

<Demo source={textareaSource}><TextareaDemo /></Demo>

`onValueChange` also gives the plain text and the ranges, `{ start, end, token }`. Use them to make your own layer, or use `splitMentionText`.

`atomicDelete` is off by default. A native field then works as the user expects: a `Backspace` removes one character. The rest of the token becomes plain text.

### Before the script runs

A server does not know the styles of the field. Thus the server HTML hides the layer until it copies them. Set `matchesField` when your classes already give the layer the text of the field. Then the server HTML shows the tokens in their place, and hydration does not move them.

```svelte
<div class="relative isolate">
	<Mention.Textarea class="{fieldClass} bg-transparent" />
	<Mention.Highlight matchesField class="{fieldClass} absolute inset-0 -z-10 text-transparent" />
</div>
```

With `matchesField`, the component adds the wrap, the overflow and a transparent border color to the layer. Your classes must give the other styles:

- The font, the line height, the letter spacing and the text alignment of the field.
- The padding, the border width, the width and the height of the field.
- Each rule that applies only to `textarea` or `input`, for example a larger font on a touch screen.
- The `dir` of the field, when you set it.
- `scrollbar-gutter: stable` on the field and on the layer, when the first value can make a textarea scroll.

A `div` does not center its text as an `input` does. If an input is taller than its line, make the line height equal to its content height.

The layer can be before or after the field in the markup.

## Async suggestions

Give a function as the `items` of a trigger. It gets the query and an `AbortSignal`, and it gives the items or a promise.

- The component waits `debounce` milliseconds after the last change of the query. The default is 150.
- It ignores an answer to an older query, and it aborts the signal of that request.
- `Mention.Loading` shows while the request runs, and `Mention.Empty` shows when no item came back.

<Demo source={asyncSource}><AsyncDemo /></Demo>

## Custom hosts

The core of the component does not read the DOM of the field. A host adapter gives it all that it needs. `Mention.Input` and `Mention.Textarea` are two adapters. A rich text editor can connect a third one to `Mention.Root`, and use the same popup and list.

```ts
type MentionHostAdapter = {
	/** The text from the last boundary to the caret, or null. */
	getTextBeforeCaret(): string | null;
	/** The rect of the position `back` characters before the caret. */
	getCaretRect(back: number): DOMRect | null;
	/** Replaces the query with the token, then puts `suffix` and the caret after it. */
	insertToken(request: { length: number; token: MentionToken; suffix: string }): void;
	/** The editable element. */
	readonly element: Element | null;
};
```

In a part inside `Mention.Root`, read the controller with `useMentionContext().controller`. Then do these steps:

1. Call `controller.connect(adapter)` when the editor mounts. It gives a function that disconnects the adapter.
2. Call `controller.update()` after each change of the text or of the selection.
3. Give each `keydown` event to `controller.handleKeydown(event)`. When it gives `true`, stop the default action of the key.
4. Call `controller.compositionStart()` and `controller.compositionEnd()` for an IME composition.

The text before the caret starts at the last boundary: the start of the paragraph, or the end of the last token. Thus a trigger in a token never opens the suggestions.

The [Composer](/docs/composer#mentions) has this adapter already. `Composer.Mention` connects the rich text composer to `Mention.Root`, and each pick becomes an atomic chip. See the mentions demo on the Composer page.

## Accessibility

- While the suggestions show, `Mention.Input` has `role="combobox"`, `aria-expanded="true"`, `aria-controls` and `aria-activedescendant`.
- `Mention.Textarea` keeps its textbox role, because HTML does not let a textarea have the combobox role. It gets `aria-controls`, `aria-activedescendant` and `aria-haspopup="listbox"`.
- The field always has `aria-autocomplete="list"`.
- The list has `role="listbox"`, and each item has `role="option"`.
- The `ArrowDown` key and the `ArrowUp` key move the active option. The `PageDown` key and the `PageUp` key go to the last option and to the first option.
- The `Enter` key and the `Tab` key insert the token. The `Escape` key closes the suggestions and keeps the text. While the list loads and no option is active, `Enter` and `Tab` do nothing. Thus `Enter` does not reach the field, and `Tab` does not leave a query as text. Press `Escape` first to leave the field. `Shift+Enter` adds a new line in a textarea and in `Composer`. An input has no new line, thus `Shift+Enter` does the same as `Enter` there.
- The `Home` key and the `End` key move the caret in the field, as in an editable combobox.
- A press on an option does not move the DOM focus from the field.
- `Mention.Highlight` has `aria-hidden="true"`. A screen reader reads the text of the field only.

## API reference

<ApiReference api={api} />
