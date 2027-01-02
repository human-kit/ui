# ScrollArea

## Description

`ScrollArea` is an area that scrolls, with scrollbars that your CSS draws. The browser scrolls the content: the wheel, the touch, the momentum and the keyboard are the native ones.

## Anatomy

- `ScrollArea.Root`
- `ScrollArea.Viewport`
- `ScrollArea.Scrollbar`
- `ScrollArea.Thumb`
- `ScrollArea.Corner`

```svelte
<ScrollArea.Root>
	<ScrollArea.Viewport class="max-h-72" aria-label="Release notes">
		{text}
	</ScrollArea.Viewport>
	<ScrollArea.Scrollbar class="w-2.5 p-0.5">
		<ScrollArea.Thumb class="rounded-full bg-neutral-400" />
	</ScrollArea.Scrollbar>
</ScrollArea.Root>
```

## Usage guidelines

- Give `ScrollArea.Viewport` a height or a maximum height, as with any element that scrolls.
- Give a flex or a grid layout to `contentClass` of the viewport: the component puts the content in a `<div>`.
- Give the scrollbar a thickness: `width` for a vertical one, and `height` for a horizontal one.
- Set `orientation="both"` and use two scrollbars, each with its own `orientation`, for a content that scrolls in the two directions.
- Give `viewport` to the root, and no `ScrollArea.Viewport`, when another component scrolls its own content.
- Add a `transition` of the opacity to the scrollbar. The component sets the opacity to 0 while the scrollbar does not show.

## API reference

- `ScrollArea.Root`
  - `orientation?: 'vertical' | 'horizontal' | 'both'` (vertical)
  - `visibility?: 'hover' | 'scroll' | 'auto' | 'always'` (hover)
  - `hideDelay?: number` (600)
  - `viewport?: HTMLElement | null`
  - `context?: ScrollAreaContext`
- `ScrollArea.Viewport`
  - `contentClass?: string`
- `ScrollArea.Scrollbar`
  - `orientation?: 'vertical' | 'horizontal'`
  - `minThumbSize?: number` (24)

## Accessibility

- The viewport is a native scroller. Assistive technology reads its scroll, and the scrollbars are `aria-hidden`.
- The viewport is a tab stop while the content overflows, and it has no tab stop while the content fits.
- The keys are the ones of the browser. The arrow keys scroll on their axis, and `Page Up`, `Page Down`, `Home` and `End` scroll vertically.
- An element that you give to `viewport` gets the same tab stop, unless it has a role, a `tabindex` or a control in it.
- With scripting off, the native scrollbar shows, and the other ones do not.
- The server writes a rule in the head of the page. It gives the edge variables and the scrollbars of the `auto` mode to the first paint, before the hydration. It needs scroll timelines.
- With an `aria-label` or an `aria-labelledby`, the viewport is a `role="region"` with that name.
- A press on a scrollbar does not move the focus.
- The focus of the viewport is the native focus. Use `:focus-visible` for the ring.
