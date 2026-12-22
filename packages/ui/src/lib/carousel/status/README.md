# Carousel Status

## API reference

### Carousel.Status

Name: `Carousel.Status`  
Description: The position of the current slide as text, such as "3 of 10".

| Prop           | Type                              | Default     | Description                                 |
| -------------- | --------------------------------- | ----------- | ------------------------------------------- |
| `children`     | `Snippet<[{ position, count }]>`  | `undefined` | The content in place of the text.           |
| `class`        | `string`                          | `undefined` | The CSS class names of the element.         |
| `element`      | `HTMLSpanElement \| null`         | `undefined` | The element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | `-`         | Other attributes go to the `<span>`.        |

## Notes

- It gives the first slide of the current stop. With 9 slides and 3 in view, the last text is "7 of 9".
- It is not a live region. The viewport is one, and the position would be read two times.
