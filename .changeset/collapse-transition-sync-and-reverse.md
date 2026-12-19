---
'@human-kit/ui': patch
---

fix(accordion, collapsible, reasoning, tree): start the open and the close of one interaction in the same frame, and reverse an interrupted transition from where it is

- `Accordion.Panel`, `Collapsible.Panel` and the `Reasoning` panels started to open two frames after the click, and started to close with the click. In an accordion with one open item, the list lost about 17px for those frames and the page below moved. The two panels now start in the frame of the click. With the same duration and easing, the height of the list stays constant.
- A panel that opens again in the middle of its close goes back from the height it has. Before, the close continued for two frames. A close in those two frames hid the panel with no transition.
- `Tree.Root`: a branch that changes again in the middle of its `itemTransition` goes back from where it is, in the time that is left. Before, its rows jumped to 0 or to their full height and started again. `itemTransition` is now one transition that Svelte can reverse. It gets `direction: 'in'` or `'out'` as before.
- Many toggles in a short time end in the correct state. The panel or the rows stay in the DOM until the last close ends.
