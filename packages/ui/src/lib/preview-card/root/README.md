# PreviewCard Root

## API reference

### PreviewCard.Root

Name: `PreviewCard.Root`  
Description: The state of one card and of the links that open it. It renders no element.

| Prop           | Type                                                             | Default     | Description                                                                                                                                    |
| -------------- | ---------------------------------------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `open`         | `boolean`                                                        | `undefined` | Whether the card is open. Use `bind:open`.                                                                                                     |
| `defaultOpen`  | `boolean`                                                        | `false`     | Whether the card is open at the start.                                                                                                         |
| `onOpenChange` | `(open: boolean, details: PreviewCardOpenChangeDetails) => void` | `undefined` | Called before the card opens or closes. `details.reason` is the cause, `details.trigger` is the link, and `details.cancel()` stops the change. |
| `delay`        | `number`                                                         | `600`       | The milliseconds that the pointer or the focus must stay on a link before the card opens. The next card opens at once.                         |
| `closeDelay`   | `number`                                                         | `300`       | The milliseconds between the moment that the pointer leaves the link and the card, and the close.                                              |
| `disabled`     | `boolean`                                                        | `false`     | Keeps the card closed. The links work.                                                                                                         |
| `triggerRef`   | `HTMLElement \| null`                                            | `null`      | The link that the card is open for, or the last one. Use `bind:triggerRef`.                                                                    |
| `children`     | `Snippet`                                                        | `undefined` | The page content with the `PreviewCard.Trigger` parts, and the `PreviewCard.Content`.                                                          |

The values of `details.reason` are `hover`, `focus`, `hover-out`, `focus-out`, `escape-key`, `trigger-press`, `other-card` and `disabled`.
