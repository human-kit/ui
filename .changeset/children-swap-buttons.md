---
'@human-kit/ui': patch
---

Button, Toggle, Tabs.Tab and Tooltip.Trigger render a different `children` snippet that you pass after the mount, in place of the old one, on the same element. They no longer log a warning in development, and you no longer need `{#key}` to change the snippet.

Button and Toggle set their attributes and handlers on the element without a spread in the browser: an attribute, a handler (also `on*capture`) or an `{@attach}` that you pass, or that a parent spread adds or removes later, is applied and removed as before. The server renders the same HTML as before. A page of 1000 buttons or toggles mounts in less time and with less memory, and the bundle of a button is about 3.8 kB gzip smaller. The package now depends on `esm-env`.
