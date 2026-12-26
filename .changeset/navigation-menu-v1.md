---
'@human-kit/ui': minor
---

Add the NavigationMenu component, the navigation of a site with links and panels of links: `Root`, `List`, `Item`, `Trigger`, `Content`, `Link`, `Viewport` and `Indicator`. It is a `<nav>` with a list, and not a menu of commands. A panel opens with the pointer after a short delay, with a press, a tap or a key, and the pointer has a safe area on its way to the panel. With a `Viewport`, one box goes from one panel to the next one, and a CSS transition can animate its size and its position. Without it, each panel goes under its trigger. The closed panels stay in the page, out of view, thus the HTML of the server has all of the links. The active link has `aria-current`, a menu can be in a panel of a different one, and there is a vertical orientation and right-to-left support.
