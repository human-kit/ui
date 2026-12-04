---
'@human-kit/ui': patch
---

Button, Toggle, Tabs.Tab and Tooltip.Trigger render a different `children` snippet that you pass after the mount, in place of the old one, on the same element. They no longer log a warning in development, and you no longer need `{#key}` to change the snippet.

Button and Toggle set their attributes and handlers on the element without a spread in the browser: an attribute, a handler (also `on*capture`) or an `{@attach}` that you pass, or that a parent spread adds or removes later, is applied and removed as before. The server renders the same HTML as before. 1000 buttons take about 8% less memory and 1000 toggles about 17% less, and the bundle of a button or a toggle is about 4 kB gzip smaller. The package now depends on `esm-env`.
