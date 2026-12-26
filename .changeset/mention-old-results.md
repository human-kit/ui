---
'@human-kit/ui': patch
---

Fix `Mention` and `Composer.Mention` with a function of `items`: the options of the query before stayed active while the next ones loaded, thus `Enter` or `Tab` inserted a person of the old query. They are now not active until the answer comes, and then the first option is active. A press still picks one. After a failed request, `Enter` works as usual.
