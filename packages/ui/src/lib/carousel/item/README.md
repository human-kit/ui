# Carousel Item

## API reference

### Carousel.Item

Name: `Carousel.Item`  
Description: One slide. It is a `group` with the role description "slide" and a name such as "2 of 5".

| Prop           | Type                                    | Default     | Description                                                      |
| -------------- | --------------------------------------- | ----------- | ---------------------------------------------------------------- |
| `index`        | `number`                                | `undefined` | The index of the slide. Give it only in `Carousel.VirtualItems`. |
| `children`     | `Snippet<[{ index, current, inView }]>` | `undefined` | The content of the slide.                                        |
| `class`        | `string`                                | `undefined` | The CSS class names of the element.                              |
| `element`      | `HTMLDivElement \| null`                | `undefined` | The element. Use `bind:element` to read it.                      |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`        | `-`         | Other attributes go to the `<div>`.                              |

Data attributes: `data-index`, `data-current` and `data-in-view`.

CSS variables: `--carousel-slide-progress`, with `slideProgress` or `stacked`. Set `--carousel-slide-size` for a slide with a size of its own.

## Notes

- A slide out of the viewport is `inert`. The slide with the focus is not.
- The carousel uses `order` and `margin-inline-start` on it. `transform` is free for your effects.
