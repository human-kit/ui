# PreviewCard

## Description

`PreviewCard` shows a card next to a link, such as a profile or the first lines of an article. The card opens when the pointer or the keyboard focus stays on the link. The link stays a normal link.

## Anatomy

```svelte
<PreviewCard.Root>
	<p>
		<PreviewCard.Trigger href="/ada" payload={ada}>Ada</PreviewCard.Trigger>
		and
		<PreviewCard.Trigger href="/grace" payload={grace}>Grace</PreviewCard.Trigger>
	</p>
	<PreviewCard.Content>
		{#snippet children({ payload }: { payload: Person })}
			<PreviewCard.Arrow />
			<strong>{payload.name}</strong>
		{/snippet}
	</PreviewCard.Content>
</PreviewCard.Root>
```

- `PreviewCard.Root`
- `PreviewCard.Trigger`
- `PreviewCard.Content`
- `PreviewCard.Arrow`: optional.

## Usage guidelines

- The content of the card must also be in the page of the link, because a touch does not open the card.
- Use one `PreviewCard.Root` for a text with many links. Give each `PreviewCard.Trigger` a `payload`.
- Use a `Tooltip` for the short description of a control, and a `Popover` for a panel that opens with a press.
- Call `details.cancel()` in `onOpenChange` to stop a change.

## Accessibility

- The card opens for a focus from the keyboard or from a screen reader, after the same delay as for the pointer.
- A focus that comes after a press does not open the card. The card also stays closed when a layer of the library closes and gives the link the focus. A focus from a script of the page can open it, because the page cannot tell it from the focus of a screen reader.
- `Tab` goes from the link to the first control in the card, and then to the next control of the page.
- `Escape` closes the card. The focus goes back to the link when it was in the card.
- The card is a `role="group"` with the name of the link. The link points at it with `aria-details` while it is open.
- A touch does not open the card. The tap follows the link, and a long press opens the menu of the browser.
