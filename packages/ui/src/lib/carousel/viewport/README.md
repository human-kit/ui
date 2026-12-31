# Carousel Viewport

## API reference

### Carousel.Viewport

Name: `Carousel.Viewport`  
Description: The scroll container of the slides. It is a tab stop, and the arrow keys go to the next and to the previous slide.

| Prop           | Type                             | Default     | Description                                 |
| -------------- | -------------------------------- | ----------- | ------------------------------------------- |
| `children`     | `Snippet`                        | `undefined` | `Carousel.Item` or `Carousel.VirtualItems`. |
| `class`        | `string`                         | `undefined` | The CSS class names of the element.         |
| `element`      | `HTMLDivElement \| null`         | `undefined` | The element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`.         |

Data attributes: `data-orientation`, `data-dragging`, `data-disabled`, `data-focused`, `data-focus-visible`, and the overflow attributes of `Carousel.Root`.

CSS variables that you can set here: `--carousel-slides-per-view`, `--carousel-gap` and `--carousel-slide-size`.

## Notes

- The browser scrolls it, thus it works before the script runs.
- A swipe or a mouse flick moves by one stop when the slides of a stop fill more than half of the viewport. Smaller slides move freely.
- `padding` with the same `scroll-padding` keeps a space around the slides.
- It is a polite live region, and it is off while the autoplay runs.
