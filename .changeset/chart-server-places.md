---
'@human-kit/ui': patch
---

pr: #399

fix(chart): the server HTML of a mark with its own categories has no `NaN`. A bar, a line, an area or a dot without a known place gets no shape on the server, and the browser draws it at hydration.
