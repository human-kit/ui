---
'@human-kit/ui': patch
---

fix: the user can go back to the value that the parent had before. With `open={value}` and no binding, a Dialog that the parent opened and then closed did not open on the next press. The same occurred with the open state of Collapsible, Drawer, Menu and Popover, and with the value of ComboBox, Rating and Select.
