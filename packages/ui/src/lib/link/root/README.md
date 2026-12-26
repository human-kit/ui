# Link Root

## API reference

### Link.Root

Name: `Link.Root`  
Description: The anchor.

| Prop           | Type                                                            | Default     | Description                                                            |
| -------------- | --------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------- |
| `href`         | `string \| null`                                                | `undefined` | The address. Without it, the element is still a link for the keyboard. |
| `disabled`     | `boolean`                                                       | `false`     | Takes the address away, and says that the link is not available.       |
| `external`     | `boolean`                                                       | `false`     | Opens a new tab, with `rel="external noopener"`.                       |
| `current`      | `boolean \| 'page' \| 'step' \| 'location' \| 'date' \| 'time'` | `false`     | Sets `aria-current`.                                                   |
| `children`     | `Snippet<[LinkRenderState]> \| Snippet`                         | `undefined` | The content. It can get the live state.                                |
| `class`        | `string`                                                        | `undefined` | The CSS class names of the element.                                    |
| `element`      | `HTMLAnchorElement \| null`                                     | `undefined` | The element. Use `bind:element` to read it.                            |
| `...restProps` | `HTMLAnchorAttributes`                                          | -           | Other attributes go to the `<a>`, also `data-sveltekit-*`.             |

Data attributes:

- `data-link-root`: always present.
- `data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible`: the state of the user.
- `data-current`, `data-disabled`, `data-external`: the state from the props.
