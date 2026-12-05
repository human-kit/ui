---
'@human-kit/ui': patch
---

Mount `Collapsible`, `Accordion`, `Progress` and `Avatar` faster.

- `Collapsible` and `Accordion`: the root, item, header, trigger and panel do less work per instance, and the panel content renders without a block of its own. The transition of the panel is lighter per panel.
- `Accordion.Header` now hydrates without a mismatch warning: the server renders the same heading blocks as the client.
- `Progress`: the root updates the attributes of its parts in one pass, and `Progress.Value` writes its text without an extra block.
- `Avatar.Image` adds its `<img>` straight to the page once the image loads, and the avatars that share an image swap to it together before the next paint.
