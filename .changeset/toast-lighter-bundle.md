---
'@human-kit/ui': patch
---

Make `Toast` lighter in the bundle: an app with a toast ships some 4.3 kB gzip less.

- The parts render their elements without a spread, and apply the props they pass on from an effect (as `Button.Root` does): the attribute, class and style code of Svelte no longer comes with a toast.
- `Toast.Viewport` renders each toast in an effect root of its own instead of a list block, and writes the announcements of its live regions by hand. A toast keeps its state and its motion when the order of the list changes.
- `bind:element` and `bind:manager` write straight to the binding, without a prop signal.
- `Portal` takes its wrapper without `bind:this`, and makes no prop signal for `target`.
