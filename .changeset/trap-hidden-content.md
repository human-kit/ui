---
'@human-kit/ui': patch
---

`Tab` stays in a dialog, a drawer or a modal popover that ends with a closed `<details>` or with a part that is `hidden="until-found"`. Before, the trap took the hidden controls there for the last stop, and the focus went out of the panel. `Shift+Tab` from the first control did nothing.
