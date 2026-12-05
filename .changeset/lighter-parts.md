---
'@human-kit/ui': patch
---

Smaller bundles and faster mount for Button, Toggle, ToggleGroup, Collapsible, Accordion, Slider and Autocomplete:

- A client build of Button and Toggle no longer contains the copy of the element that the server renders.
- A Toggle outside a ToggleGroup no longer loads the code that a grouped toggle needs.
- The parts of ToggleGroup, Collapsible, Accordion and Slider render their element without a spread, a binding or a block for their children, and apply the extra attributes that you pass by hand. An attribute that a parent adds later is still applied, and removed when it goes away. The server still renders a spread.
- ComboBox, Select, Autocomplete and ListBox track their item labels, visible items and disabled keys with one signal per collection, in place of the reactive `Set` and `Map` of `svelte/reactivity`, and the keyboard navigation of a list keeps its focus stores without `svelte/store`: about 0.6 kB gzip less for each.
- `Accordion.Header` renders one heading element per level, and keeps the attributes that you pass when the level changes.
- `Autocomplete.Item` and the parts of Accordion and Slider compute their state when it is read, without a derived value per instance.
- `ListBox.Item` (and the items of Select, ComboBox and Autocomplete built on it) reads enter, leave, focus and blur from the events that Svelte delegates, and adds no listener of its own; its state is computed when it is read, with one effect instead of three. An `onpointerover`, `onpointerout`, `onmouseover`, `onmouseout`, `onfocusin` or `onfocusout` that you give an item runs before the item's own handling.
- `Slider.Thumb` adds no focus listeners and no effect to follow the focus ring; `Slider.Root` runs one effect, and the sliders of a page share one listener for the reset of a form.
