---
'@human-kit/ui': patch
---

The day period segment of `TimePicker.Input` takes the letters of the locale, for example `π` and `μ` in Greek, `ص` and `م` in Arabic, and `午前` and `午後` from a Japanese keyboard. Before, it took only `a` and `p`, so a phone with no Latin keyboard could not change it. `a` and `p` continue to work in each locale.
