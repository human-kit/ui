---
'@human-kit/ui': patch
---

`Chart.Root` without `locale` takes the locale of `LocaleProvider` for its numbers and dates. A chart from a server then has the same texts in each browser.
