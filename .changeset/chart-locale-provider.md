---
'@human-kit/ui': patch
---

pr: #399

`Chart.Root` without `locale` takes the locale of `LocaleProvider` for its numbers and dates. A chart from a server then has the same texts in each browser.
