# Carousel Indicators

## API reference

### Carousel.Indicators

Name: `Carousel.Indicators`  
Description: One button for each stop, such as dots or thumbnails.

| Prop           | Type                                      | Default     | Description                                                            |
| -------------- | ----------------------------------------- | ----------- | ---------------------------------------------------------------------- |
| `tabs`         | `boolean`                                 | `false`     | Makes the indicators a `tablist`, and each slide the panel of its tab. |
| `children`     | `Snippet<[{ index, position, current }]>` | `undefined` | The indicator of a stop. The default is a `Carousel.Indicator`.        |
| `class`        | `string`                                  | `undefined` | The CSS class names of the element.                                    |
| `element`      | `HTMLDivElement \| null`                  | `undefined` | The element. Use `bind:element` to read it.                            |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`          | `-`         | Other attributes go to the `<div>`.                                    |

Data attributes: `data-orientation`.

## Notes

- When it scrolls, it keeps the current indicator in view. It does not scroll the page.
- Use `tabs` only when each slide has an indicator.
