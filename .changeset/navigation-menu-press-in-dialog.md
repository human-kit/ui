---
'@human-kit/ui': patch
---

Fix a press on the open panel of a NavigationMenu that is in a dialog, or in any element that can take the focus, such as `<main tabindex="-1">`. In Safari a link of the panel did nothing: the panel closed before the click. In each browser a press on the text of the panel closed it.
