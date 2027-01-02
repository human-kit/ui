# ComboBox Status

## API reference

### ComboBox.Status

Name: `ComboBox.Status`  
Description: Visually-hidden `aria-live="polite"` region that announces the number of results visible in the popover as the filter changes.

| Prop            | Type                        | Default     | Description                                                                                |
| --------------- | --------------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| `formatMessage` | `(count: number) => string` | `undefined` | Builds the announced message from the visible item count. Defaults to a localized message. |

## Notes

- The count includes a disabled item that the user sees. Thus it agrees with the list on the screen.
- The default message is localized through `LocaleProvider` (`combobox.noResults`, `combobox.oneResult`, `combobox.multipleResults`).
- The region only announces while the popover is open; when closed it renders an empty message, so closing never announces "no results".
- A removed tag is announced by `ComboBox` itself. The status says nothing more until the user types, selects, or opens the list again, thus a screen reader gets one message.
- Mirrors `Autocomplete.Status`.
