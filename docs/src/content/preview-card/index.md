---
title: PreviewCard
description: A card that opens when the pointer or the keyboard focus stays on a link, with delays, a safe area, an arrow, and one card for many links with a payload.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Shared from './demos/shared.svelte';
	import sharedSource from './demos/shared.svelte?highlight';
	import api from './api.json';
</script>

# PreviewCard

`PreviewCard` shows a card next to a link, such as a profile or the first lines of an article. The card opens when the pointer or the keyboard focus stays on the link. The link stays a normal link.

**The content of the card must also be in the page of the link, because a touch does not open the card.** A user with a touch screen sees only the link.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`PreviewCard.Root` renders no element, thus you can use it in a paragraph. `PreviewCard.Trigger` is the link. `PreviewCard.Content` is the card, and the `PreviewCard.Arrow` in it is optional.

```svelte
<script>
	import { PreviewCard } from '@human-kit/ui';
</script>

<PreviewCard.Root>
	<PreviewCard.Trigger href="/ada">Ada</PreviewCard.Trigger>
	<PreviewCard.Content>
		<PreviewCard.Arrow />
		Ada Lovelace, mathematician
	</PreviewCard.Content>
</PreviewCard.Root>
```

## One card for many links

Put many triggers in one root. Give each `PreviewCard.Trigger` a `payload`: the `children` snippet of `PreviewCard.Content` gets the one of the open link. When the pointer goes from one link to the next one, the card moves and does not close. In a text, `placement="top"` keeps the next lines free.

<Demo source={sharedSource}><Shared /></Demo>

## Open state

The component holds the open state. Use `bind:open` to read it or to set it. `bind:triggerRef` gives the link that the card is open for.

`onOpenChange` runs before each change. `details.reason` is the cause: `hover`, `focus`, `hover-out`, `focus-out`, `escape-key`, `trigger-press`, `other-card` or `disabled`. Call `details.cancel()` to stop the change.

## Pointer and touch

- The card opens after `delay`, and closes after `closeDelay`. While a card is open, the next one opens at once.
- The pointer has a safe area on its way to the card, and the card stays open while the pointer is on it.
- A press on the link closes the card and follows the link.
- A touch does not open the card. The tap follows the link, and a long press opens the menu of the browser.
- In a link with many lines of text, the card goes against the line that the pointer is on.

## When to use it

Use a [Tooltip](/docs/tooltip) for the short description of a control. Use a [Popover](/docs/popover) for a panel that opens with a press, or for a panel that a touch must open.

## Styles

- `PreviewCard.Content` shows `data-state` and `data-placement`. Animate the enter and the exit with a CSS transition on `data-starting-style` and `data-ending-style`. See [Motion](/docs/motion).
- `data-instant` is on a card that shows with no delay, because another card is open or closed a moment before. It is also on the card that goes away for it. Remove the motion under it.
- `PreviewCard.Content` has the variables `--trigger-width`, `--available-width`, `--available-height` and `--transform-origin`.
- `PreviewCard.Arrow` shows `data-placement`. The card writes its `left` or its `top`.
- `PreviewCard.Trigger` shows `data-state` and `data-pressed`.
- `PreviewCard.Content` also shows `data-switching` after the open card goes from one link to a different one, until it closes. Add a transition to `left` and `top` for it, and the card moves smoothly between two links.

The attribute stays for the next moves. To animate the content at each move, put it in a `{#key payload}` block:

```svelte
<PreviewCard.Content class="card">
	{#snippet children({ payload })}
		{#key payload}
			<div class="card-content">{payload.name}</div>
		{/key}
	{/snippet}
</PreviewCard.Content>

<style>
	:global(.card[data-switching]) {
		transition:
			left 0.2s,
			top 0.2s;
	}
	:global(.card[data-switching] .card-content) {
		animation: fade-in 0.2s;
	}
</style>
```

## Keyboard

- A focus from the keyboard opens the card after `delay`.
- `Tab` goes from the link to the first control in the card, and then to the next control of the page.
- `Enter` follows the link.
- `Escape` closes the card. The focus goes back to the link when it was in the card.

## Accessibility

- The card is a `role="group"` with the name of the link. The link points at it with `aria-details` while the card is open.
- A focus from the keyboard or from a screen reader opens the card. A focus that comes after a press does not open it.
- The card stays closed when a dialog, a menu, or a different layer of the library closes and gives the focus back to the link.
- A focus from a script of the page can open the card, because the page cannot tell it from the focus of a screen reader.
- The closed card is not in the page.

## API reference

<ApiReference api={api} />
