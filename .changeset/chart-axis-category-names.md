---
'@human-kit/ui': patch
---

pr: #290

fix(chart): two names of categories on an axis do not touch.

When two names of a band or point axis would overlap, or be less than about 4 px apart side by side, the axis shows one of every few names. An axis whose names have room is the same as before, and so is one whose names your CSS turns. The tooltip, the data table and the names of the points keep each category. The axis measures after the mount, thus a server render has all of the names.
