---
'@human-kit/ui': patch
---

`Avatar` rendered elements again with no need, with all Svelte versions. In an `Avatar.Group`, each avatar got a new element when one more avatar joined, also at hydration. `Avatar.Fallback` got a new element when the image failed. The elements stay now. 1.23.1 and earlier have this fault.
