---
'@human-kit/ui': patch
---

Fix the accessible name in the server HTML. The server writes the root before its label, thus the root had no `aria-labelledby` until the page hydrated. A screen reader that read the page before that found an element with no name, or with the default name.

- This applies to the label of `Progress`, `CheckboxGroup`, `RadioGroup`, `Rating`, `Slider`, `PinInput` and `ColorPicker`, and to the title of a `Dialog` or a `Drawer` that is open on the server.
- The first label of `Progress`, `CheckboxGroup` and `RadioGroup`, and the first title of `Dialog` and `Drawer`, now has the id of the root with `-label` at the end. Before, it was a generated id.
- A label with an `id` of its own gives the name after the hydration, as before. To have that name in the server HTML also, set `aria-labelledby` on the root.
- You do not need to change your code.
