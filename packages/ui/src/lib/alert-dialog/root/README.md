# AlertDialog Root

## API reference

### AlertDialog.Root

Name: `AlertDialog.Root`  
Description: Holds the open state and the action that runs. It makes no element.

| Prop             | Type                                 | Default       | Description                                                              |
| ---------------- | ------------------------------------ | ------------- | ------------------------------------------------------------------------ |
| `open`           | `boolean`                            | `undefined`   | The open state. Use `bind:open` for the two directions.                  |
| `defaultOpen`    | `boolean`                            | `false`       | The open state at the start.                                             |
| `controlledOpen` | `boolean`                            | `false`       | Your code has full control of the open state.                            |
| `onOpenChange`   | `(open: boolean) => void`            | `undefined`   | Reports each change of the open state.                                   |
| `pending`        | `boolean`                            | `false`       | Holds the dialog open while your own code runs, for example a form.      |
| `triggerRef`     | `HTMLElement \| null`                | `the trigger` | The element that gets the focus when the dialog closes.                  |
| `children`       | `Snippet<[state: AlertDialogState]>` | `undefined`   | The parts. It receives `isOpen`, `pending`, `error`, `open` and `close`. |
