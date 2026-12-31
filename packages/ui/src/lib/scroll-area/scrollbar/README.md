# ScrollArea Scrollbar

## API reference

### ScrollArea.Scrollbar

Name: `ScrollArea.Scrollbar`  
Description: The track of a scrollbar, over the end edge of the area. It takes no space from the content.

| Prop           | Type                             | Default     | Description                                                                        |
| -------------- | -------------------------------- | ----------- | ---------------------------------------------------------------------------------- |
| `orientation`  | `'vertical' \| 'horizontal'`     | `undefined` | The direction of the scrollbar. The default is the one of the root, or `vertical`. |
| `minThumbSize` | `number`                         | `24`        | The shortest length of the thumb, in pixels.                                       |
| `children`     | `Snippet`                        | `undefined` | The thumb.                                                                         |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.                                                |
| `style`        | `string`                         | `undefined` | The inline style of the element.                                                   |
| `element`      | `HTMLDivElement \| null`         | `undefined` | The element. Use `bind:element` to read it.                                        |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`. `aria-hidden` is set.                          |

Data attributes:

- `data-scroll-area-scrollbar`: always present.
- `data-orientation`: `vertical` or `horizontal`.
- `data-visible`: present while the scrollbar shows.
- `data-hovered`, `data-scrolling`, `data-dragging`: the state of the pointer and of the scroll.

A press on the track moves the content by a page, and it repeats while the user holds the press. With `Shift` or `Alt`, the thumb goes to the pointer. A wheel over the scrollbar scrolls the content.

```svelte
<ScrollArea.Scrollbar class="w-2.5 p-0.5 transition-opacity">
	<ScrollArea.Thumb class="rounded-full bg-neutral-400" />
</ScrollArea.Scrollbar>
```
