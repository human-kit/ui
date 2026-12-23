---
'@human-kit/ui': minor
---

Add `autoHighlight` and `ComboBox.Empty` to `ComboBox`.

- `autoHighlight` on `ComboBox.Root` highlights the first enabled match each time the search text changes. The `Enter` key then selects it. The default is `false`, thus nothing changes in an application that does not set it.
- `ComboBox.Empty` is the content of the list while there is no match. It accepts a `class` and all of the attributes of a `<div>`. The `emptyPlaceholder` prop of `ComboBox.List` continues to work.
- The documentation tells when to filter the items in your own code: only when a server does the search. The component filters local items, and a second filter with `inputValue` hides the other items after a selection.
