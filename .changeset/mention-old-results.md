---
'@human-kit/ui': patch
---

pr: #395

Fix `Mention` and `Composer.Mention` with a function of `items`: the options of the query before stayed active while the next ones loaded, thus `Enter` or `Tab` inserted a person of the old query. They are now not active until the answer comes, and then the first option is active. A press still picks one. During the load, `Enter` does not reach the field and `Tab` does not leave it. `Escape` closes the list, and then they work as usual. After a failed request, they also work as usual.
