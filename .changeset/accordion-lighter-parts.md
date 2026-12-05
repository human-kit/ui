---
'@human-kit/ui': patch
---

Make `Accordion` lighter.

- The parts read their props without a prop signal each, and write `bind:element`, `bind:value` and `bind:context` straight to the binding.
- `Accordion.Header` renders the heading for its `level` without a block. A new `level` still replaces the element in place, with its content, its props and its binding.
