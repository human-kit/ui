---
'@human-kit/ui': patch
---

Mount `Collapsible`, `Progress` and `Avatar` faster. The collapsible panel keeps its element while closed but renders its content only when it opens, and the root, trigger and panel do less work per instance. The progress root now updates the attributes of its parts in one pass, and the value writes its text without an extra block. `Avatar.Image` adds its `<img>` straight to the page once the image loads, and the avatars that share an image swap to it together before the next paint.
