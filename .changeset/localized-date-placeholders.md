---
'@human-kit/ui': patch
---

Fix the placeholders of an empty date segment, so that they follow the locale. Before, the day, the month, and the year of an empty `DatePicker` or `DateRangePicker` always showed `dd`, `mm`, and `yyyy`. For example, the locale `es-CO` showed `dd/mm/yyyy`. It now shows `dd/mm/aaaa`.

- About 40 languages have their own letters, for example `jj/mm/aaaa` (French) and `TT.MM.JJJJ` (German). The letters are the same as the letters that the browsers show in an empty date input.
- A regional variant uses the letters of its language, so `es-CO` and `es-MX` both use the Spanish letters. A language that is not in the table keeps `dd`, `mm`, and `yyyy`.
- The order of the segments and the separators do not change. The screen reader still reads the localized word for an empty segment, and not the letters. The `TimePicker` does not change.
- You do not need to change your code. The server and the client write the same letters.
