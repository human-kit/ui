# Reasoning Content

## API reference

### Reasoning.Content

Name: `Reasoning.Content`  
Description: The text of the reasoning, and the steps. It is a `Collapsible.Panel` and the element that scrolls. It is not a live region.

| Prop               | Type                             | Default     | Description                                                                                                  |
| ------------------ | -------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------ |
| `threshold`        | `number`                         | `8`         | The distance from the bottom, in pixels, that still counts as the bottom.                                    |
| `onAtBottomChange` | `(atBottom: boolean) => void`    | `undefined` | Called when the content comes to the bottom, or goes away from it.                                           |
| `forceMount`       | `boolean`                        | `true`      | Keeps the closed content in the DOM, and hidden. The steps in it then give the running label to the trigger. |
| `children`         | `Snippet`                        | `undefined` | The text of the reasoning, and the steps.                                                                    |
| `class`            | `string`                         | `undefined` | The CSS class names of the element.                                                                          |
| `element`          | `HTMLDivElement \| null`         | `undefined` | The content element. Use `bind:element` to read it.                                                          |
| `...restProps`     | `HTMLAttributes<HTMLDivElement>` | `-`         | Other attributes go to the `<div>`. `role="region"`, `aria-labelledby` and `tabindex="0"` are set.           |

Data attributes:

- `data-reasoning-content`: always present.
- `data-streaming`: present while the agent thinks.
- `data-at-bottom`: present while the content shows the end of the text.
- `data-open`, `data-closed`, `data-starting-style` and `data-ending-style`: the state of the panel, as on `Collapsible.Panel`.

Give the content a height and `overflow-y: auto`. While the run streams, the content keeps the end of the text in view. A scroll up of the user stops it, also inside the `threshold`. A scroll back down to the end starts it again. A button that opens a part of the content, such as a step, stays in its place, and the follow stops. It starts again at the end, or when the step closes with the end in view or before it is fully open. A popup takes no room in the content, thus its button does not stop the follow. The follow moves at once, also with `scroll-behavior: smooth`. The jump of `Reasoning.JumpToLatest` is then smooth.

```svelte
<Reasoning.Content class="max-h-64 overflow-y-auto">
	<p>{text}</p>
	<Reasoning.JumpToLatest>Jump to latest</Reasoning.JumpToLatest>
</Reasoning.Content>
```
