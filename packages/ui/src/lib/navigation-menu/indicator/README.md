# NavigationMenu Indicator

## API reference

### NavigationMenu.Indicator

Name: `NavigationMenu.Indicator`  
Description: A mark that follows the trigger of the open panel, such as a line or an arrow. It is in the page only while a panel is open.

| Prop           | Type                              | Default     | Description                                                       |
| -------------- | --------------------------------- | ----------- | ----------------------------------------------------------------- |
| `children`     | `Snippet`                         | `undefined` | The content of the mark.                                          |
| `class`        | `string`                          | `undefined` | The CSS class names of the mark.                                  |
| `element`      | `HTMLSpanElement \| null`         | `null`      | The mark element. Use `bind:element` to read it.                  |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | `-`         | Other attributes go to the `<span>`. The part sets `aria-hidden`. |

Data attributes:

- `data-navigation-menu-indicator`: always present.
- `data-orientation`: `horizontal` or `vertical`.
- `data-state`: `open` or `closed`.
- `data-entering`: present during the enter animation.
- `data-exiting`: present during the exit animation.
- `data-starting-style`: present for the first painted frame of an enter. A CSS transition starts from the styles that you give it.
- `data-ending-style`: present during the exit. A CSS transition goes to the styles that you give it.

CSS variables:

- `--active-trigger-left` and `--active-trigger-top`: the position of the trigger.
- `--active-trigger-width` and `--active-trigger-height`: the size of the trigger.
