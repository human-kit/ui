---
'@human-kit/ui': minor
---

pr: #281

Add ScrollArea, an area that scrolls with scrollbars that your CSS draws. The browser scrolls the content: the wheel, the touch, the momentum and the keyboard are the native ones. `ScrollArea.Root` takes `orientation` and `visibility` (`hover`, `scroll`, `auto` or `always`), and it shows the edges with hidden content as data attributes and as CSS variables, for a fade or a shadow. `ScrollArea.Scrollbar` and `ScrollArea.Thumb` give the drag of the thumb, the press and hold on the track and a shortest length for the thumb, also in a right-to-left area. The `viewport` prop connects the scrollbars to the scroller of another component, such as a virtualized `ListBox.Root`. `contentClass` on the viewport gives a layout to the content, and `bind:context` on the root tells the edges in a script. In a page with no script, the native scrollbar shows. With a finger, only the thumb takes the touch: a swipe or a tap on the track scrolls the content as on any page, and it does not jump by a page.
