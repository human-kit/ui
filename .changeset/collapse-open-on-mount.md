---
'@human-kit/ui': patch
---

Collapsible and Accordion panels that are open when the client mounts them (`defaultOpen`, or inside a dialog or a drawer that renders them on each open) now appear at their full height. They measured their content before it was in the document, took 0 as their size, and then grew to the content under the panel's transition every time they mounted.
