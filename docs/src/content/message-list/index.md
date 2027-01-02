---
title: MessageList
description: A headless chat transcript that follows an answer as it streams, keeps the view in place when older messages come, and stays fast with thousands of messages of any height.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import History from './demos/history.svelte';
	import historySource from './demos/history.svelte?highlight';
	import api from './api.json';
</script>

# MessageList

`MessageList` is the transcript of a chat. It starts at the latest message, it follows an answer that streams, and it stops when the user scrolls up. Only the messages near the viewport are in the page, and the messages can have any height. The component has no styles.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`MessageList.Root` holds the state. `MessageList.Viewport` is the element that scrolls: it gets the messages, and its children are the content of one message. `MessageList.ScrollToLatest` is a button that is in the page only while the user is away from the end.

```svelte
<script>
	import { MessageList } from '@human-kit/ui';
</script>

<MessageList.Root>
	<MessageList.Viewport
		items={messages}
		isOwn={(message) => message.role === 'user'}
		streaming={answering}
		aria-label="Conversation"
		class="h-96"
	>
		{#snippet children(message)}
			<MessageList.Item>{message.text}</MessageList.Item>
		{/snippet}
	</MessageList.Viewport>
	<MessageList.ScrollToLatest>Scroll to the latest message</MessageList.ScrollToLatest>
</MessageList.Root>
```

Give the viewport a height. Each message needs a key: the default is its `id`, and `getItemKey` returns another one.

## The latest message

The list shows the latest message first, also in the HTML of the server. The page does not jump when the script starts.

While the user is at the end, the list follows new messages and an answer that grows. It stops in these cases:

- The user scrolls up. The text then stays in place while the answer grows below it.
- The user selects text. The list follows again when the selection goes. When new content comes below the viewport in that time, `data-at-bottom` goes and the unread count starts.
- The user opens a disclosure in a message, such as a `Reasoning.Trigger`. The trigger stays under the pointer.

The list follows again when the user comes back to the end. `data-at-bottom` is on the root and on the viewport while the list follows, and `onAtBottomChange` reports each change.

`MessageList.ScrollToLatest` gives the number of unread messages to its children, and as `data-unread`. The number goes down as the user scrolls to the new messages.

## New messages

When messages come while the user is away from the end, `firstUnreadKey` of the context is the key of the first one. Use it for a divider before that message.

```svelte
<MessageList.Root bind:context={list}>
	<MessageList.Viewport items={messages}>
		{#snippet children(message)}
			{#if message.id === list?.firstUnreadKey}
				<div>New messages</div>
			{/if}
			<MessageList.Item>{message.text}</MessageList.Item>
		{/snippet}
	</MessageList.Viewport>
</MessageList.Root>
```

The key does not go away when the user gets to the end: the user still reads the messages then. It changes in these cases:

- The user sends a message, or another conversation comes. There is no key then.
- The user read all the messages and goes away from the end again. The next new message then gives its key.

## The messages of the user

`isOwn` tells which messages are the ones of the user. A new message of the user always comes into view, from any scroll position.

With `anchor="start"`, the new message goes to the top of the viewport, and the answer grows below it. The user then reads the answer from its start, and the text does not move. Use this value for a chat with an agent. The default is `end`, for a chat between people.

Set `scroll-padding-top` on the viewport for a space above that message. The viewport can get smaller, as for the keyboard of a phone. When the answer then does not fit below the question, the list follows the end.

## Older messages

`onReachStart` runs when the user comes near the oldest message. Add the older messages at the start of `items`: the view stays in place. When `onReachStart` returns a promise, the list waits for it before the next call. Remove the prop when there are no more messages.

While older messages load, a scroll that gets to the start of the list does not continue in the page. The list stays below the pointer, and the user can continue when the messages come.

`header` is content before the oldest message, such as a status. Give it a height that does not change.

<Demo source={historySource}><History /></Demo>

## Dates and groups

The snippet can render more than the message. Put a date or the name of the author before `MessageList.Item`, and use the index to read the message before it.

```svelte
{#snippet children(message, index)}
	{#if messages[index - 1]?.day !== message.day}
		<div>{message.day}</div>
	{/if}
	<MessageList.Item>{message.text}</MessageList.Item>
{/snippet}
```

For a date that stays at the top, read `firstVisibleKey` of the context. It is the key of the message at the top edge of the viewport. Put the date in the root, over the viewport. The key changes only when another message gets to the edge, thus a scroll in a long message does no work. The example above uses the two keys.

## Animations

A message that comes live has `data-starting-style` for its first painted frame. Give it the styles that a CSS transition starts from. For a keyframe animation, use `data-entering`, which stays until the animation ends. The first messages, the older messages and a message that comes back into the page with a scroll do not get them.

```css
[data-message-list-item] {
	transition:
		opacity 200ms ease-out,
		translate 200ms ease-out;
}

[data-message-list-item][data-starting-style] {
	opacity: 0;
	translate: 0 8px;
}
```

Move the message with `translate`, and do not animate its height: the list measures it.

`MessageList.ScrollToLatest` stays in the page until its exit ends. For a CSS transition, give the styles of `data-starting-style` and `data-ending-style`. While it leaves, it takes no focus and no clicks.

## Scroll to a message

`bind:context` on the root gives the state and the actions. In a component in the list, `getMessageListContext()` returns the same object.

```svelte
<script>
	let list = $state.raw();
</script>

<button onclick={() => list.scrollToMessage('m42', { align: 'center', focus: true })}>
	Show the message
</button>

<MessageList.Root bind:context={list}>...</MessageList.Root>
```

`scrollToMessage(key, options)` also finds a message that is not in the page. It returns `false` when no message has the key. `scrollToLatest()` goes to the end and follows it. `atBottom`, `unread`, `firstUnreadKey` and `firstVisibleKey` are reactive.

## Heights

The list measures each message, thus an image, a code block or an open panel can change the height of a message at any time. Give no height to the list. For messages that the list did not measure, it uses the average of the others. `estimatedHeight` sets this value, for a better scrollbar at the start.

While the user reads older messages, the line at the top of the viewport stays in place. It stays when a message changes its height, also the message that holds the line. It also stays when the width changes, as when a phone turns.

An image with `width` and `height` attributes is still a good idea: its message then has the correct height before the image loads.

## Styling

Style the parts with your own classes. `contentClass` is the class of the element that holds the messages, for a padding or a maximum width.

- `data-own` is on a message of the user, and `data-streaming` is on the last message while it grows.
- `data-focus-visible` is on the message that has the focus of the keyboard.
- `data-at-bottom` is on the root and on the viewport while the list follows.

A short transcript is at the top of the viewport. For the bottom, set `margin-bottom: 0 !important` with `contentClass`.

The viewport counts its scroll from the end. Thus `scrollTop` is 0 at the latest message, and it is negative above it.

## Limits

- The find command of the browser finds only the messages in the page. For a short transcript, `virtualized={false}` keeps all the messages in the page. For a long one, search in your data and call `scrollToMessage`.
- A text selection keeps its messages in the page, up to 300 messages. After `Ctrl+A`, a copy contains only the messages in the page.
- The HTML of the server has only the latest messages. Until the script starts, a scroll up shows empty space. For a short transcript, `virtualized={false}` puts all the messages in the HTML.

## Usage guidelines

- Set `streaming` while the last message grows, and remove it at the end. The screen reader then reads the full answer.
- Keep the key of a message when your server gives it an id. A new key makes a new message.
- Use `getAnnouncement` for a long answer, for example to announce only that the answer is ready.

## Accessibility

- The viewport is a `feed`, and each message is an `article` with its position. Give the viewport a name with `aria-label` or `aria-labelledby`.
- The viewport is a tab stop. `Page Down` and `Page Up` move the focus to the next and the previous message. `Home` and `End` go to the first and the last message. A part of a message that scrolls and has the focus, such as `Reasoning.Content`, scrolls to its end first.
- A message that is longer than the viewport scrolls to its end first, and the next key press goes to the next message.
- The message that has the focus stays in the page, also when it scrolls out of the viewport. When it goes away, the next message takes the focus.
- The list is not a live region. A `log` would read each new word of an answer, and each old message that a scroll brings into the page. The list announces one time each complete message of the others, up to 500 characters.
- When the user asks for less motion, each scroll is instant.

## API reference

<ApiReference api={api} />
