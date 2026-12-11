# Sortable DropIndicator

## API reference

### Sortable.DropIndicator

Name: `Sortable.DropIndicator`  
Description: A line where the item lands. It is optional: the items can make room with `--sortable-shift` instead. Put one in each list. It is in the document only while its list is the target of a drag. It has `position: absolute` and `aria-hidden`, thus give the list `position: relative`.

| Prop           | Type                             | Default     | Description                                  |
| -------------- | -------------------------------- | ----------- | -------------------------------------------- |
| `children`     | `Snippet`                        | `undefined` | The content of the line.                     |
| `class`        | `string`                         | `undefined` | The CSS class names of the line.             |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | The other attributes go to the line element. |

The component sets `left`, `top` and the length of the line. It finds the place in the measures of the pick-up, thus use it with items that do not move. Give it a thickness and a color with a class. The line starts in the middle of the gap between two items. It does not show at the place of the item, where a drop moves nothing. It shows `data-orientation` and `data-index`, and it carries `--sortable-indicator-x`, `--sortable-indicator-y` and `--sortable-indicator-size`.

```svelte
<Sortable.DropIndicator class="h-0.5 -translate-y-1/2 rounded-full bg-blue-500" />
```
