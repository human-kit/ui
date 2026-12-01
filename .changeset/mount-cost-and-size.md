---
'@human-kit/ui': patch
---

Less work on mount and smaller bundles:

- Autocomplete and ListBox register their items during setup, and not in an effect after mount. 50 autocompletes mount in about 40% less time.
- Collapsible and Accordion do not measure or observe a closed panel.
- Progress, NumberField, Slider, Select, Rating and PinInput share their `Intl.NumberFormat` formatters, and do not make a locale store for each instance.
- Each localized string is its own export, thus a bundle keeps only the strings that its components use. Select, Rating, PinInput, Slider and Combobox are about 3.5 kB gzip smaller.
