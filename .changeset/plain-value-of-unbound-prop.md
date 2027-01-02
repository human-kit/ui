---
'@human-kit/ui': patch
---

A component that you do not bind keeps the list that it wrote as it is. Before, Svelte gave a deep proxy of it, and a long list was slow. The uploads of 1,000 files in a `FileUpload` with no `bind:files` now take approximately one eighth of the time. The objects in such a list are also the ones of your page, thus `===` finds them.
