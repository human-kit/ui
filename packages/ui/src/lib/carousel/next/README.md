# Carousel Next

## API reference

### Carousel.Next

Name: `Carousel.Next`  
Description: The button that goes to the next slide, or to the next page.

| Prop           | Type                                | Default     | Description                                 |
| -------------- | ----------------------------------- | ----------- | ------------------------------------------- |
| `children`     | `Snippet`                           | `undefined` | The content of the button.                  |
| `class`        | `string`                            | `undefined` | The CSS class names of the element.         |
| `element`      | `HTMLButtonElement \| null`         | `undefined` | The element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLButtonElement>` | `-`         | Other attributes go to the `<button>`.      |

Data attributes: the ones of `Button.Root`.

## Notes

- At the last slide without a loop, it has `aria-disabled` and it stays in the tab order.
