# TextArea

## Description

`TextArea` is a headless native multiline text input with modality-aware focus state, RAC-style disabled and read-only booleans, validation data attributes, and optional auto-resize behavior.

## Anatomy

- `TextArea`

```svelte
<TextArea aria-label="Message" placeholder="Write your message..." required autoResize />
```

## Usage guidelines

- Use native textarea props like `name`, `value`, `placeholder`, `rows`, `cols`, `maxlength`, and `wrap` directly on `TextArea`.
- Use `disabled`, `readonly`, `invalid`, and `required` to control validation and interaction state while keeping native behavior.
- Enable `autoResize` when the textarea should grow with content. Use `minRows` and `maxRows` to bound the height.
- The server cannot measure the text. With `autoResize` it writes `rows`, or `field-sizing: content` when the text can wrap. Set the width of the textarea in CSS, because `field-sizing` also applies to the width.
- Style state with `data-focused`, `data-focus-visible`, `data-hovered`, `data-disabled`, `data-readonly`, `data-invalid`, `data-required`, and `data-autoresize`.

## API reference

`TextArea` supports:

- `disabled?: boolean`
- `readonly?: boolean`
- `invalid?: boolean`
- `required?: boolean`
- `autoResize?: boolean`
- `minRows?: number`
- `maxRows?: number`
- `value?: string`
- `defaultValue?: string`: the value at the start. A `<form>` reset takes the first value back.
- `element?: HTMLTextAreaElement | null`
- `...restProps: HTMLTextareaAttributes`

## Accessibility

- `TextArea` renders a native `<textarea>`.
- `TextArea` supports `bind:value`.
- `data-focus-visible` follows the shared modality contract and only appears for keyboard or virtual focus.
- `invalid` maps to `aria-invalid`, `readonly` maps to `readonly` and `aria-readonly`, and `required` maps to `required` and `aria-required`.
- Native textarea semantics already expose multiline textbox behavior, so no manual `aria-multiline` is needed.
