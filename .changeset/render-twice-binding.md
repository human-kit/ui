---
'@human-kit/ui': patch
---

Breadcrumbs and Avatar.Group: the server HTML of a folded trail and of a group past `max` is correct in each Svelte version from 5.31. The second server render is now the one that Svelte does for a `bind:`, thus a change in the renderer of Svelte cannot break it.
