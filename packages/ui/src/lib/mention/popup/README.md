# Mention Popup

## API reference

### Mention.Popup

Name: `Mention.Popup`  
Description: The floating panel of the suggestions, in a portal, positioned against the caret. A press in it does not take the focus from the field.

| Prop              | Type                             | Default          | Description                                            |
| ----------------- | -------------------------------- | ---------------- | ------------------------------------------------------ |
| `placement`       | `ExtendedPlacement`              | `'bottom-start'` | The position against the caret.                        |
| `offset`          | `number`                         | `4`              | The distance from the caret, in pixels.                |
| `shouldFlip`      | `boolean`                        | `true`           | Moves the popup to the other side when space is short. |
| `boundaryElement` | `Element \| null`                | `null`           | The element that gives the limits of the position.     |
| `children`        | `Snippet`                        | `undefined`      | The list, the loading state and the empty state.       |
| `element`         | `HTMLDivElement \| null`         | `null`           | The popup element. Use `bind:element`.                 |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>` | `-`              | The other attributes of the popup.                     |
