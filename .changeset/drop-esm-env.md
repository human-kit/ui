---
'@human-kit/ui': patch
---

Remove the `esm-env` dependency. The package now picks its browser flag with a `#env` subpath import and the same export conditions. Browser bundles still drop the server copy of each part, and server bundles drop the browser copy. No API change.
