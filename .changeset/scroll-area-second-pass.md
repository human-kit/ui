---
'@human-kit/ui': patch
---

A `ScrollArea` inside `Breadcrumbs`, a chart, `Carousel` or `Mention` could lose its rules in the server HTML, when the server had to render that part two times. Before the page hydrated, the edge fades and the scrollbar of the `auto` mode did not show. On a page with no script, the native scrollbar did not come back. The rules are in the head again. 1.23.1 and earlier have this fault.
