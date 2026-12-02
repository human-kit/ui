---
'@human-kit/ui': patch
---

Less work on mount:

- TimePicker, DatePicker, DateRangePicker and Calendar keep their segment labels, their date formatters and the locale of the runtime in a cache, and do not make them again for each instance. 100 time pickers mount in about 40% less time.
- The labels of Progress, Rating, PinInput, Slider, Select and ColorPicker register with their root during setup, and not in an effect after mount.
- `Avatar.Image` uses one effect, and not three.
