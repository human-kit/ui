---
'@human-kit/ui': patch
---

A server that gets a different locale with each request keeps a limited number of number formatters. Before, `Progress`, `Meter` and `NumberField` kept one for each locale for as long as the server was up.
