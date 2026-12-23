---
'@human-kit/ui': patch
---

fix(chart): the labels of a time axis show the same calendar field at each tick.

Before, the first tick of a month had no day: "Jun, 3 Jun, 5 Jun". The first month of a year had only the year: "2025, Feb, Mar". Now they are "1 Jun, 3 Jun, 5 Jun" and "Jan, Feb, Mar", with "2025" on a second line below "Jan". The axis reserves the space for that line. Between ticks of hours, midnight shows its day, also on the first day of a month: "1 Jun". `tickFormat` of `scaleTime` puts a line break between the two lines.
