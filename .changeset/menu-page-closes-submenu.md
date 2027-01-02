---
'@human-kit/ui': patch
---

A menu that the page closes takes its open submenu with it, and the focus goes back to the trigger. Before, the submenu stayed over the menu until the end of the exit animation, and the focus went to the page. The focus also goes back to the trigger when the page opens and closes a menu that the user closed before with the Escape key.
