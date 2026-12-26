---
'@human-kit/ui': patch
---

Fix the focus ring in Firefox after a key press that follows a mouse press. Before, `data-focus-visible` stayed off on the day of a calendar after the user clicked and then pressed an arrow key. Firefox does not match `:focus-visible` in that case. The ring now follows the last input of the user: after a key press, it shows.
