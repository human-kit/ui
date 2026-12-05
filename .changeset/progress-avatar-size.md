---
'@human-kit/ui': patch
---

Make `Progress` and `Avatar` lighter in the bundle, and mount `Progress` faster.

- `Progress` writes a whole percentage ("31%") without a number formatter in the locales that write it that way (English, Japanese, Chinese, Portuguese and others): the first formatter of a page costs some 25 ms, which the first bar paid at mount. Other values and locales, and the `format` prop, still use `Intl.NumberFormat`, with the same text as before.
- `Progress` and `Avatar` apply the attributes of their elements from an effect instead of a template attribute, and write `bind:element` and `bind:context` straight to the binding: an app with a progress bar or an avatar no longer bundles the attribute and prop code of Svelte for them (about 1.4 kB and 1.7 kB gzip less).
