---
'@human-kit/ui': patch
---

Make `Avatar` lighter: `Avatar.Fallback`, and `Avatar.Root` in a group, show and hide their element without a block. Hydration still keeps the fallback of the server, and removes it when the image loaded before hydration.
