---
'@human-kit/ui': patch
---

Remove the `esm-env` dependency. The package now reads `import.meta.env.SSR` in a browser build and falls back to a `window` check elsewhere, so browser bundles still drop the server copy of each part. No API change.
