# MessageList

## Description

`MessageList` is the transcript of a chat. It starts at the latest message, it follows an answer that streams, and it stops when the user scrolls up. It keeps only the messages near the viewport in the page, and the messages can have any height. The component has no styles.

## Anatomy

- `MessageList.Root`
- `MessageList.Viewport`
- `MessageList.Item`
- `MessageList.ScrollToLatest`

```svelte
<MessageList.Root>
	<MessageList.Viewport
		items={messages}
		isOwn={(message) => message.role === 'user'}
		streaming={answering}
		aria-label="Conversation"
		style="height: 480px"
	>
		{#snippet children(message)}
			<MessageList.Item>{message.text}</MessageList.Item>
		{/snippet}
	</MessageList.Viewport>
	<MessageList.ScrollToLatest>Scroll to the latest message</MessageList.ScrollToLatest>
</MessageList.Root>
```

## Usage guidelines

- Give the viewport a height, or a maximum height in a flex column.
- Give each message an `id`, or give `getItemKey`. The key must stay the same while the message changes.
- Replace the message that streams, or change it in place. The list keeps its scroll position in the two cases.
- Give the viewport an accessible name with `aria-label` or `aria-labelledby`.
- Render one `MessageList.Item` for each message. A date separator or the name of a group goes before it, in the same snippet.
- Use `firstUnreadKey` of the context for a "New messages" divider, and `firstVisibleKey` for a date that stays at the top.
- Animate a new message with `[data-entering]`. Move it with `translate`, and do not animate its height.
- Use `anchor="start"` for a chat with an agent. A new question then goes to the top, and the answer grows below it.
- Do not use `mask-image` or `transform` on the content element to move it: the list measures the messages in it.

## Accessibility

- `MessageList.Viewport` is a `role="feed"` and a tab stop. `MessageList.Item` is an `<article>` with `aria-posinset` and `aria-setsize`.
- `Page Up` and `Page Down` move the focus between the messages. `Home` and `End` go to the first and the last message. A message that is longer than the viewport scrolls first, and so does a part of a message that scrolls and has the focus.
- The list is not a live region. A screen reader reads an answer one time, when `streaming` goes to `false`, and it does not read the messages of the user.
- `Shift`, `Ctrl`, `Alt` and `Meta` with these keys, and the keys in a text field, stay with the browser.
- A smooth scroll is instant when the user asks for less motion.

## Limits

- The find command of the browser finds only the messages in the page. Use `virtualized={false}` for a short transcript, or give your own search with `scrollToMessage`.
- A text selection keeps its messages in the page, up to 300 messages. A longer copy, such as `Ctrl+A`, contains only the messages in the page.
- The HTML of the server has only the latest messages. Until the script starts, a scroll up shows empty space.
