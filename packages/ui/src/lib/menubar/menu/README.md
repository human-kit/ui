# Menubar Menu

## API reference

### Menubar.Menu

Name: `Menubar.Menu`  
Description: One menu of the bar. It makes no element. It holds a `Menubar.Trigger` and a `Menubar.Content`.

| Prop            | Type                                                      | Default     | Description                                                                    |
| --------------- | --------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------ |
| `value`         | `string \| number`                                        | `generated` | The value of this menu in the bar.                                             |
| `disabled`      | `boolean`                                                 | `false`     | Disables this menu. The arrow keys go over it.                                 |
| `onOpenChange`  | `(open: boolean, details: MenuOpenChangeDetails) => void` | `undefined` | Called when this menu opens or closes. `details.cancel()` stops the change.    |
| `loop`          | `boolean`                                                 | `true`      | In the panel, the arrow keys go from the last item to the first one, and back. |
| `typeahead`     | `boolean`                                                 | `true`      | In the panel, the text that the user types moves the focus to an item.         |
| `closeOnSelect` | `boolean`                                                 | `true`      | Closes the menu when the user selects an item. An item can replace this value. |
| `children`      | `Snippet`                                                 | `undefined` | The `Menubar.Trigger` and the `Menubar.Content`.                               |
