---
'@human-kit/ui': patch
---

Make a flick close a `Drawer` less abruptly. `--drawer-swipe-strength` was at its minimum of `0.1` for each flick, from 0.4 px/ms, thus a transition that uses it closed in two frames. The value now falls with the speed up to a really hard throw of 5 px/ms: with a transition of 300 ms, a light flick takes approximately 160 ms and a hard one 90 ms. The values change for each release between 0.2 px/ms and 5 px/ms. A slower release and the range from `0.1` to `1` do not change.

The strength also returns to `1` after the panel goes to a snap point. Before, a snap point set from a button moved the panel at the speed of the last swipe.
