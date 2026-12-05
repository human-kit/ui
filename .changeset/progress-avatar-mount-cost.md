---
'@human-kit/ui': patch
---

Progress and Avatar mount faster, with less memory and less code.

- The elements of `Progress.Root`, `Progress.Label`, `Progress.Value`, `Progress.Track`, `Progress.Indicator`, `Avatar.Root`, `Avatar.Image` and `Avatar.Fallback` no longer spread their props on the client. Each element sets its attributes and passes your other props on (attributes, handlers, `{@attach}`) from the one effect that updates it, and the children render without a block of their own. The server renders the same attributes.
- Progress: the numbers are read from the props when needed, and only the formatted text is kept. A bar without a `LocaleProvider` subscribes to nothing.
- Avatar: avatars that show the same image share one load. A page with the same picture many times makes one request and one update for all of them, instead of one per avatar. The load lets go of the avatars once the image loads or fails, thus nothing keeps an avatar in memory after it goes; a later avatar of an image that failed tries it again. 500 avatars take about 0.7 MB of memory.
- `Progress.Label` follows a new `id`: the bar's `aria-labelledby` takes it.
- The parts no longer render an empty `class` attribute when you pass no `class`.
- `Progress.Root` treats a `min` or `max` of `null` as not set, like `undefined`.
