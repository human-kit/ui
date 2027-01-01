---
'@human-kit/ui': patch
---

`Avatar` with Svelte before 5.52: when the image was loaded before the page hydrated, the server page around the avatar was thrown away and rendered again. Hydration keeps it now. 1.23.1 and earlier have this fault.
