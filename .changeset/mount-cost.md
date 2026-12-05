---
'@human-kit/ui': patch
---

Less work on mount and smaller bundles:

- Autocomplete and ListBox register their items during setup, and not in an effect after mount. 50 autocompletes mount in about 40% less time.
- TimePicker, DatePicker, DateRangePicker and Calendar keep their segment labels, their date formatters and the locale of the runtime in a cache, and do not make them again for each instance. 100 time pickers mount in about 40% less time.
- Collapsible and Accordion do not measure or observe a closed panel, and the transition of a panel uses one effect, and not three.
- The labels of Progress, Rating, PinInput, Slider, Select and ColorPicker register with their root during setup, and not in an effect after mount. `Avatar.Image` uses one effect, and not three.
- Progress, NumberField, Slider, Select, Rating and PinInput share their `Intl.NumberFormat` formatters, and do not make a locale store for each instance.
- Each localized string is its own export, thus a bundle keeps only the strings that its components use. Select, Rating, PinInput, Slider and Combobox are about 3.5 kB gzip smaller.
