---
title: ScrollArea
description: A native scroller with scrollbars that your CSS draws, a thumb to drag, a track to press and hold, four visibility modes, right-to-left support, and the hidden edges as data attributes and CSS variables for a fade.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Horizontal from './demos/horizontal.svelte';
	import horizontalSource from './demos/horizontal.svelte?highlight';
	import Both from './demos/both.svelte';
	import bothSource from './demos/both.svelte?highlight';
	import List from './demos/list.svelte';
	import listSource from './demos/list.svelte?highlight';
	import api from './api.json';
</script>

# ScrollArea

`ScrollArea` is an area that scrolls, with scrollbars that your CSS draws. The browser scrolls the content: the wheel, the touch, the momentum and the keyboard are the native ones. The component draws the scrollbars over the content, and it tells you which edges have hidden content.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`ScrollArea.Viewport` is the element that scrolls. `ScrollArea.Scrollbar` is the track, and `ScrollArea.Thumb` is the part of it that the user drags. `ScrollArea.Root` holds the state for the parts.

```svelte
<script>
	import { ScrollArea } from '@human-kit/ui';
</script>

<ScrollArea.Root>
	<ScrollArea.Viewport class="max-h-72" aria-label="Release notes">
		{notes}
	</ScrollArea.Viewport>
	<ScrollArea.Scrollbar class="w-2.5 p-0.5">
		<ScrollArea.Thumb class="rounded-full bg-neutral-400" />
	</ScrollArea.Scrollbar>
</ScrollArea.Root>
```

Give the viewport a height or a maximum height. Give the scrollbar a thickness. The scrollbars are over the content and take no space, thus the page does not move when they come.

## Direction

The content scrolls in the vertical direction. Set `orientation="horizontal"` for the other one. The scrollbar takes the direction of the root.

<Demo source={horizontalSource}><Horizontal /></Demo>

Set `orientation="both"` for the two directions, and give each scrollbar its own `orientation`. `ScrollArea.Corner` paints the square between them. In this example, the scrollbars show at all times.

<Demo source={bothSource}><Both /></Demo>

## When the scrollbars show

`visibility` has four values:

- `hover` shows the scrollbars while the pointer is over the area, and while the content scrolls. It is the default.
- `scroll` shows them only while the content scrolls.
- `auto` shows them while the content is longer than the area.
- `always` shows them at all times.

`hideDelay` is the time that a scrollbar stays after the last scroll, or after the pointer leaves. While a scrollbar does not show, the component sets its opacity to 0, and it takes no pointer events. Add `transition-opacity` for a fade, or use `data-visible` for a different effect.

## Hidden content at an edge

The root and the viewport show `data-overflow-y-start` and `data-overflow-y-end` while there is hidden content at that edge. `data-overflow-x-start` and `data-overflow-x-end` do the same for the horizontal direction. Start and end follow the direction of the text.

The root also gives the distance to each edge in a CSS variable, such as `--scroll-area-overflow-y-start`. The first example uses the variables for a fade that grows with the scroll. The value goes from `0px` to `100px`. A longer distance does not change a fade, thus the browser does no work in the middle of a long content.

The variables are correct before the page hydrates, in the browsers with scroll timelines. The data attributes come with the hydration. For a fade that is there from the first paint, use the variables.

To read the edges in a script, use `bind:context` on the root. It has `hasOverflowX`, `hasOverflowY`, `overflowXStart`, `overflowXEnd`, `overflowYStart`, `overflowYEnd` and `scrolling`, and each one is reactive. In a component in the area, `getScrollAreaContext()` returns the same object.

```svelte
<script>
	let area = $state.raw();
</script>

<ScrollArea.Root bind:context={area}>...</ScrollArea.Root>
<button disabled={area?.overflowYEnd}>Accept the terms</button>
```

## Layout of the content

The component puts the content in a `<div>` that it observes. A `flex`, a `gap` or a `grid` on the viewport thus applies to that element, and not to your content. Give the class to `contentClass`:

```svelte
<ScrollArea.Viewport class="max-h-72" contentClass="flex flex-col gap-2 p-4">...</ScrollArea.Viewport>
```

## The scroller of another component

Some components scroll their own content, such as a virtualized `ListBox`. Give that element to `viewport`, and do not use `ScrollArea.Viewport`.

<Demo source={listSource}><List /></Demo>

The component hides the native scrollbar of that element after the page loads. When the server renders the element, set `scrollbar-width: none` in your CSS too. The native scrollbar then does not show before that.

A plain element gets a tab stop while its content is longer than it is, as `ScrollArea.Viewport` does. An element with a role other than `region`, with a `tabindex` or with a control in it keeps its keyboard as it is.

## A page with no script

Without scripting, nothing draws the scrollbars. The server then writes a rule in a `<noscript>` in the head of the page. A thin native scrollbar shows, and the other ones do not. For another width, give the viewport a class with `scrollbar-width: auto !important`. With scripting, the rule does nothing, and the page does not move when it hydrates. Only the thumb comes after the page hydrates, because its length needs a measurement. Add `transition-opacity` to the thumb, and it fades in.

## Pointer and touch

- A drag of the thumb scrolls the content.
- A press on the track moves the content by a page towards the pointer. It repeats while the user holds the press.
- A press on the track with `Shift` or `Alt` moves the thumb to the pointer, and the thumb then follows the pointer.
- A wheel over a scrollbar scrolls the content.
- A touch on the content scrolls it as on any page. The component does not change the touch.
- With a finger, only the thumb takes the touch. A touch on the rest of the track scrolls the content, and it does not move it by a page.
- Keep the scrollbar thin on a touch screen. To make the thumb easy to take, give it a pseudo-element that is larger than the bar, as the demos do. The press area is then larger, and the bar looks the same.

## Keyboard

The viewport is a tab stop while the content is longer than the area, and the keys are the ones of the browser. `ArrowUp`, `ArrowDown`, `PageUp`, `PageDown`, `Home`, `End` and `Space` scroll it vertically. `ArrowLeft` and `ArrowRight` scroll it horizontally. In an area that scrolls only horizontally, the other keys scroll the page. The viewport has no tab stop while the content fits. Set `tabindex={-1}` on the viewport when the content has its own tab stops and one more is not useful.

## Usage guidelines

- Give a flex or a grid layout to `contentClass`, and not to `class`.
- Use `minThumbSize` on the scrollbar for the shortest length of the thumb. The default is 24 pixels.
- Style the thumb with `transform` if you need it. The component moves the thumb with the `translate` property.
- Put a sticky header in the viewport, as in any scroller.

## Accessibility

- The viewport is a native scroller, thus assistive technology reads and controls its scroll. The scrollbars are `aria-hidden`: they would tell the same thing twice.
- With an `aria-label` or an `aria-labelledby`, the viewport is a `role="region"` with that name. Give a name to an area that has a tab stop.
- The viewport uses the native focus. Draw the ring with `:focus-visible`.
- A press on a scrollbar does not move the focus.
- The thumb keeps a visible color in the forced colors mode of the operating system.
- When the user asks for less motion, a press on the track moves the content with no animation.

## API reference

<ApiReference api={api} />
