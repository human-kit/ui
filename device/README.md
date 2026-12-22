# Device tests

Runs a scenario file on the iOS Simulator (Mobile Safari), the Android emulator (Chrome and Gboard)
and desktop Safari, on the free runners of GitHub. The touches are touches of the system, not DOM
events. Nothing here is for `main`.

## Run a scenario

1. Make a branch from this one with a name that starts with `throwaway/devices-`.
2. Write `device/scenarios/<name>.mjs`. `docs.mjs` is a sample.
3. Set `device/run.json`: `site` is `docs`, `scenarios` is the path of the file, and `platforms` has
   one or more of `ios-18`, `ios-26`, `android-36`, `android-34`, `macos-15`. These start at once.
   `ios-18-arm` and `ios-26-arm` are faster, but often no runner is free and GitHub cancels the job
   after about 15 minutes: start it again. `only` is a regular
   expression for the names of the scenarios.
4. Push the branch. The run has one job for each platform, with three artifacts: the results, the
   screenshots and the videos. For two scenarios, Android takes about 3 minutes and iOS about 24, of
   which 20 are the start of the simulator.

## The device in a scenario

A place is a selector or `[x, y]` in CSS pixels of the viewport.

- `d.tap(place)`, `d.doubleTap(place)`, `d.longPress(place, ms)`
- `d.drag(place, [dx, dy], { ms, hold, at })`: `hold` is the time before the finger moves, `at` is a
  part of the element, such as `[0.5, 0.1]`
- `d.rect(selector, { scroll: true })`, `d.eval(js)`, `d.wait(ms)`
- `d.type(text)`, `d.press('enter' | 'delete' | 'space')`, `d.hideKeyboard()`: the keys on the screen
- `d.rotate('LANDSCAPE' | 'PORTRAIT')`: iOS and Android
- `snap(label, value)`: waits until the page is quiet, then saves a screenshot, the events and `value`

In the iOS Simulator a double tap is sometimes only one tap, also in a plain `contenteditable`.
Look at the events of a step before you call it a bug.

With `variants: [{ name, url }]` the file runs on each variant, and the log ends with a comparison.
The server listens on `127.0.0.1` only. The emulator gets to it with `adb reverse`.
