# Menubar Content

## API reference

### Menubar.Content

Name: `Menubar.Content`  
Description: The panel of a menu, or of a submenu (`role="menu"`). It is a `Menu.Content` with the arrow keys between the menus of the bar.

It has all of the props of `Menu.Content`. These defaults are different:

| Prop              | Type                | Default          | Description                                                                                                                                          |
| ----------------- | ------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `placement`       | `ExtendedPlacement` | `'bottom-start'` | The position against the trigger. For a submenu and for a vertical bar, the default is `right-start`, or `left-start` when the bar is right to left. |
| `dir`             | `'ltr' \| 'rtl'`    | `undefined`      | The panel is in a portal. When the bar is right to left, the component sets `rtl`.                                                                   |
| `aria-labelledby` | `string`            | the trigger id   | The name of the panel. The panel of a submenu gets no default.                                                                                       |

Data attributes:

- `data-menubar-content`: always present.
- `data-switching`: present after the user goes from one open menu to a different one. The new panel has it until it closes, and the old panel while it goes out.
- `data-instant`: present at the same times as `data-switching`. Remove the motion under it.
- `data-state`, `data-placement`, `data-starting-style`, `data-ending-style`, `data-entering` and `data-exiting`: the state of the panel, as on `Menu.Content`.
