# Carousel SlideTriggers

## API reference

### Carousel.SlideTriggers

Name: `Carousel.SlideTriggers`  
Description: One button for each stop, such as dots or thumbnails.

| Prop           | Type                                      | Default     | Description                                                                |
| -------------- | ----------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| `tabs`         | `boolean`                                 | `false`     | Makes the slide triggers a `tablist`, and each slide the panel of its tab. |
| `children`     | `Snippet<[{ index, position, current }]>` | `undefined` | The slide trigger of a stop. The default is a `Carousel.SlideTrigger`.     |
| `class`        | `string`                                  | `undefined` | The CSS class names of the element.                                        |
| `element`      | `HTMLDivElement \| null`                  | `undefined` | The element. Use `bind:element` to read it.                                |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`          | `-`         | Other attributes go to the `<div>`.                                        |

Data attributes: `data-orientation`.

## Notes

- When it scrolls, it keeps the current slide trigger in view. It does not scroll the page.
- Use `tabs` only when each slide has a slide trigger.
