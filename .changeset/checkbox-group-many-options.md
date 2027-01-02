---
'@human-kit/ui': patch
---

`CheckboxGroup` stays fast with a large set of options. A filter that removed 990 of 1,000 selected
options stopped the page for more than one minute, and it now takes less than 200 milliseconds. The
options that leave in one update are one call of `onChange`, and not one call for each option.
