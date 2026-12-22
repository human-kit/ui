# Device tests

Runs a scenario file on the iOS Simulator (Mobile Safari), the Android emulator (Chrome and Gboard)
and desktop Safari, on the free runners of GitHub. The touches are touches of the system, not DOM
events. Nothing here is for `main`.

## Run a scenario

1. Make a branch from this one with a name that starts with `throwaway/devices-`.
2. Write `device/scenarios/<name>.mjs`. `docs.mjs` is a sample.
3. Set `device/run.json`: `site` is `docs`, `scenarios` is the path of the file, and `platforms` has
   one or more of `ios-18`, `ios-26`, `android-36`, `android-34`, `macos-15`. `only` is a regular
   expression for the names of the scenarios.
4. Push the branch. The run has one job for each platform, with two artifacts: the results with the
   screenshots, and the videos.

## The device in a scenario

A place is a selector or `[x, y]` in CSS pixels of the viewport.

- `d.tap(place)`, `d.doubleTap(place)`, `d.longPress(place, ms)`
- `d.drag(place, [dx, dy], { ms, hold, at })`: `hold` is the time before the finger moves, `at` is a
  part of the element, such as `[0.5, 0.1]`
- `d.pinch([x, y], from, to)`: screen points, iOS only
- `d.rect(selector, { scroll: true })`, `d.eval(js)`, `d.wait(ms)`
- `d.type(text)`, `d.press('enter' | 'delete' | 'space')`, `d.hideKeyboard()`: the keys on the screen
- `d.rotate('LANDSCAPE' | 'PORTRAIT')`: iOS and Android
- `snap(label, value)`: waits until the page is quiet, then saves a screenshot, the events and `value`

With `variants: [{ name, url }]` the file runs on each variant, and the log ends with a comparison.
The server listens on `127.0.0.1` only. The emulator gets to it with `adb reverse`.
