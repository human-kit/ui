---
'@human-kit/ui': minor
---

pr: #288

Add the PreviewCard component, a card that opens when the pointer or the keyboard focus stays on a link: `Root`, `Trigger`, `Content` and `Arrow`. It has a delay to open and to close, and a safe area for the pointer on its way to the card. One card can serve many links: each `Trigger` has a `payload`, and the `children` snippet of `Content` gets it. The link stays a normal link: a press, a tap and a long press do what they do on each link. A keyboard user goes into the card with `Tab`. In a link with many lines of text, the card goes against the line that the pointer is on.
