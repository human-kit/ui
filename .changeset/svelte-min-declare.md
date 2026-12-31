---
'@human-kit/ui': patch
---

pr: #416

`Link`, `Meter`, `Progress`, `Command` and `TagsInput`: they work on the server with Svelte 5.31.0 to 5.34.1. The package accepts those versions, but a page with one of these components gave an error on the server.
