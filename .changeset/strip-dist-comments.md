---
'@human-kit/ui': patch
---

Publish the JavaScript of the package without comments: the `.js` modules and the `.svelte` components in `dist` are about a fifth smaller (2.4 MB to 1.9 MB), and so is the unminified code that a bundler reads from them. The type declarations keep their docs, so editors still show them. Annotations that tools read (`@__PURE__`, `svelte-ignore`, legal comments) stay.
