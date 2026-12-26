---
'@human-kit/ui': minor
---

The peer range of Svelte is now `^5.31.0`. It was `^5.0.0`, but the package as a whole does not compile below 5.31. If your application has an older Svelte 5, update it: a package manager that enforces peer dependencies stops the install. This includes an application on Svelte 5.20 to 5.30 that imports only some components from their subpaths, which could compile before.
