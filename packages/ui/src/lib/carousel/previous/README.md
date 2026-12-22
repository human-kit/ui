# Carousel Previous

## API reference

### Carousel.Previous

Name: `Carousel.Previous`  
Description: The button that goes to the previous slide, or to the previous page.

| Prop           | Type                                | Default     | Description                                 |
| -------------- | ----------------------------------- | ----------- | ------------------------------------------- |
| `children`     | `Snippet`                           | `undefined` | The content of the button.                  |
| `class`        | `string`                            | `undefined` | The CSS class names of the element.         |
| `element`      | `HTMLButtonElement \| null`         | `undefined` | The element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLButtonElement>` | `-`         | Other attributes go to the `<button>`.      |

Data attributes: the ones of `Button.Root`.

## Notes

- At the first slide without a loop, it has `aria-disabled` and it stays in the tab order.
