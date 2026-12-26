# Form Root

## API reference

### Form.Root

Name: `Form.Root`  
Description: A native form that validates its fields and shows their errors.

| Prop           | Type                                                                                        | Default     | Description                                                                |
| -------------- | ------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| `schema`       | `StandardSchema<Output>`                                                                    | `undefined` | A validator for the values, from any library that follows Standard Schema. |
| `values`       | `unknown`                                                                                   | `undefined` | The values to validate, when your code holds them with their types.        |
| `errors`       | `FormErrors \| null`                                                                        | `undefined` | Errors from a server, by field name. The key `''` is for the form.         |
| `validateOn`   | `'submit' \| 'blur' \| 'change'`                                                            | `'submit'`  | When a field shows its first error.                                        |
| `revalidateOn` | `'submit' \| 'blur' \| 'change'`                                                            | `'change'`  | When a field that was validated is validated again.                        |
| `onSubmit`     | `(details: FormSubmitDetails<Output>) => FormErrors \| void \| Promise<FormErrors \| void>` | `undefined` | Gets the values when they are valid. It can return errors by field name.   |
| `enhance`      | `FormEnhance`                                                                               | `undefined` | The `enhance` action of SvelteKit.                                         |
| `children`     | `Snippet<[form: FormContext]>`                                                              | `undefined` | The fields and the submit button.                                          |
| `class`        | `string`                                                                                    | `undefined` | The CSS class names of the element.                                        |
| `context`      | `FormContext`                                                                               | `undefined` | A bindable reference to the state of the form.                             |
| `element`      | `HTMLFormElement \| null`                                                                   | `null`      | A bindable reference to the element.                                       |
| `...restProps` | `HTMLFormAttributes`                                                                        | `-`         | The other attributes go to the element.                                    |

It shows `data-form-root`, `data-submitting`, `data-validating` and `data-submitted`.

### Context utilities

`getFormContext()` gives the state of the form around a part of your own: `submitting`, `validating`, `submitted`, `errors`, `validate()`, `setErrors(errors)` and `focusFirstError()`.
