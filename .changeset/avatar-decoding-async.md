---
'@human-kit/ui': patch
---

Avatar: the `<img>` of `Avatar.Image` has `decoding="async"`. Give `decoding` to change it. An image that the browser has in its cache resolves during setup, thus mount does less work.
