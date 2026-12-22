# Carousel SlideTrigger

## API reference

### Carousel.SlideTrigger

Name: `Carousel.SlideTrigger`  
Description: The button that goes to one slide.

| Prop           | Type                                | Default     | Description                                 |
| -------------- | ----------------------------------- | ----------- | ------------------------------------------- |
| `index`        | `number`                            | required    | The index of the slide.                     |
| `children`     | `Snippet`                           | `undefined` | The content of the button.                  |
| `class`        | `string`                            | `undefined` | The CSS class names of the element.         |
| `element`      | `HTMLButtonElement \| null`         | `undefined` | The element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLButtonElement>` | `-`         | Other attributes go to the `<button>`.      |

Data attributes: `data-current`, with the ones of `Button.Root`.

CSS variables: `--carousel-current`, with `progress` on the root: from `0` to `1`, how much this is the current one.

## Notes

- For a slide that is not a stop, it goes to the stop that holds the slide. The slide trigger of that stop is then the current one.
- It has no content of its own. Its name is "Go to slide 2" in the locale of the page.
