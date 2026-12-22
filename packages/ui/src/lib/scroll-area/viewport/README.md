# ScrollArea Viewport

## API reference

### ScrollArea.Viewport

Name: `ScrollArea.Viewport`  
Description: The element that scrolls. It is a native scroller with its own scrollbars hidden.

| Prop           | Type                             | Default     | Description                                                                 |
| -------------- | -------------------------------- | ----------- | --------------------------------------------------------------------------- |
| `children`     | `Snippet`                        | `undefined` | The content that scrolls.                                                   |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.                                         |
| `style`        | `string`                         | `undefined` | The inline style of the element.                                            |
| `element`      | `HTMLDivElement \| null`         | `undefined` | The element. Use `bind:element` to read it.                                 |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`. A `tabindex` or a `role` of yours wins. |

Data attributes:

- `data-scroll-area-viewport`: always present.
- `data-has-overflow-x`, `data-has-overflow-y`, `data-overflow-x-start`, `data-overflow-x-end`, `data-overflow-y-start`, `data-overflow-y-end`: the same as on the root.

The content is in a `<div data-scroll-area-content>`, which the component observes. Put a flex or a grid layout on an element of your own in the viewport.

```svelte
<ScrollArea.Viewport class="max-h-72" aria-label="Release notes">
	<div class="grid gap-2 p-4">...</div>
</ScrollArea.Viewport>
```
