---
'@human-kit/ui': patch
---

`TextArea` without `autoResize` keeps its height. It removed the height of its `style` at the mount.
It also removed the height that the user gave with a drag of the corner, at the next key.
