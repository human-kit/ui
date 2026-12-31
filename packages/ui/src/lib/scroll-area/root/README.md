# ScrollArea Root

## API reference

### ScrollArea.Root

Name: `ScrollArea.Root`  
Description: The area. It holds the state of the scroll for the parts, and it shows the edges with hidden content.

| Prop           | Type                                        | Default      | Description                                                                          |
| -------------- | ------------------------------------------- | ------------ | ------------------------------------------------------------------------------------ |
| `orientation`  | `'vertical' \| 'horizontal' \| 'both'`      | `'vertical'` | The directions in which the content scrolls.                                         |
| `visibility`   | `'hover' \| 'scroll' \| 'auto' \| 'always'` | `'hover'`    | When the scrollbars show.                                                            |
| `hideDelay`    | `number`                                    | `600`        | The time that a scrollbar stays after the last scroll or the hover, in milliseconds. |
| `viewport`     | `HTMLElement \| null`                       | `undefined`  | The element that scrolls, in place of `ScrollArea.Viewport`.                         |
| `context`      | `ScrollAreaContext`                         | `undefined`  | The edges with hidden content. Use `bind:context` to read them.                      |
| `children`     | `Snippet`                                   | `undefined`  | The viewport, the scrollbars and the corner.                                         |
| `class`        | `string`                                    | `undefined`  | The CSS class names of the element.                                                  |
| `style`        | `string`                                    | `undefined`  | The inline style of the element.                                                     |
| `element`      | `HTMLDivElement \| null`                    | `undefined`  | The element. Use `bind:element` to read it.                                          |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`            | `-`          | Other attributes go to the `<div>`.                                                  |

`ScrollAreaContext` has `hasOverflowX`, `hasOverflowY`, `overflowXStart`, `overflowXEnd`, `overflowYStart`, `overflowYEnd` and `scrolling`. `getScrollAreaContext()` returns it in a component in the area.

An element that you give to `viewport` gets a tab stop while its content overflows. An element with a role other than `region`, with a `tabindex` or with a control in it keeps its keyboard as it is.

Data attributes:

- `data-scroll-area-root`: always present.
- `data-orientation`: `vertical`, `horizontal` or `both`.
- `data-has-overflow-x`, `data-has-overflow-y`: present while the content is longer than the viewport.
- `data-overflow-x-start`, `data-overflow-x-end`, `data-overflow-y-start`, `data-overflow-y-end`: present while there is hidden content at that edge.
- `data-hovered`, `data-scrolling`, `data-dragging`: the state of the pointer and of the scroll.

CSS variables:

- `--scroll-area-overflow-x-start`, `--scroll-area-overflow-x-end`, `--scroll-area-overflow-y-start`, `--scroll-area-overflow-y-end`: the distance to that edge, from `0px` to `100px`.
- `--scroll-area-corner-width`, `--scroll-area-corner-height`: the size of the corner.

```svelte
<ScrollArea.Root viewport={list}>
	<ListBox.Root bind:element={list} {items} virtualizer={{}} class="max-h-72 overflow-y-auto">
		{#snippet children(item)}
			<ListBox.Item id={item.id}>{item.name}</ListBox.Item>
		{/snippet}
	</ListBox.Root>
	<ScrollArea.Scrollbar class="w-2.5"><ScrollArea.Thumb /></ScrollArea.Scrollbar>
</ScrollArea.Root>
```
