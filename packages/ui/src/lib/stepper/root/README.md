# Stepper Root

## API reference

### Stepper.Root

Name: `Stepper.Root`
Description: The current step, the completed steps, and the checks between them.

| Prop           | Type                                       | Default        | Description                                                                                |
| -------------- | ------------------------------------------ | -------------- | ------------------------------------------------------------------------------------------ |
| `value`        | `string \| number`                         | the first step | The value of the current step. You can bind it with `bind:value`.                          |
| `defaultValue` | `string \| number`                         | `undefined`    | The step at the start, for when you give no `value`.                                       |
| `onChange`     | `(value, details) => void`                 | `undefined`    | Runs before the current step changes. `details` has `reason`, `cancel()` and `isCanceled`. |
| `onComplete`   | `() => void`                               | `undefined`    | Runs when the user completes the last step. Each step is then completed.                   |
| `completed`    | `(string \| number)[]`                     | `[]`           | The values of the completed steps. You can bind it with `bind:completed`.                  |
| `linear`       | `boolean`                                  | `true`         | The user must complete each step before the next one.                                      |
| `orientation`  | `'horizontal' \| 'vertical'`               | `'horizontal'` | The axis of the list. It sets the arrow keys of the triggers.                              |
| `focusTarget`  | `'panel' \| 'field' \| 'none'`             | `'panel'`      | Where the focus goes after `Stepper.Next` or `Stepper.Previous`.                           |
| `getText`      | `(details) => string \| null \| undefined` | the locale     | Makes a text for a screen reader. `details` has `key`, `value`, `index` and `count`.       |
| `disabled`     | `boolean`                                  | `false`        | Disables each trigger and each button.                                                     |
| `children`     | `Snippet<[StepperHelpers]>`                | `undefined`    | The parts. The snippet gets the state and the functions of the stepper.                    |
| `class`        | `string`                                   | `undefined`    | The CSS class names of the element.                                                        |
| `element`      | `HTMLDivElement \| null`                   | `null`         | A bindable reference to the root element.                                                  |

Data attributes: `data-stepper-root`, `data-orientation`, `data-disabled`, `data-pending`, `data-complete`.

CSS variables: `--stepper-progress`, the part of the steps that is complete, for example `50%`.
