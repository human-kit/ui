# Composer Button

## API reference

### Composer.Button

Name: `Composer.Button`  
Description: A button that runs a built-in command, or a custom press. A format command also gets `aria-pressed`.

| Prop           | Type                                  | Default     | Description                                               |
| -------------- | ------------------------------------- | ----------- | --------------------------------------------------------- |
| `command`      | `ComposerCommandName`                 | `undefined` | The built-in command, for example `'undo'` or `'unlink'`. |
| `onPress`      | `(composer: ComposerContext) => void` | `undefined` | Runs on a press, after the command.                       |
| `disabled`     | `boolean`                             | `false`     | Disables the button.                                      |
| `element`      | `HTMLButtonElement \| null`           | `null`      | The element. Bindable.                                    |
| `...restProps` | `HTMLButtonAttributes`                | `-`         | Other attributes of the button.                           |

Data attributes: `data-active`, `data-disabled`, `data-focus-visible`.
