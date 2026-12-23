# Dropzone

## Description

`Dropzone` is a headless file-drop surface. It makes a `<button>` element that takes the focus, and a hidden `<input type="file">` element. Thus the user selects the files with a click, with the keyboard, with a drag, or from the clipboard. The component then sends the native `File` objects that it accepts.
It is encoding-agnostic — consumers own how files are stored or rendered.

## Anatomy

- `Dropzone`

```svelte
<Dropzone
	accept=".pdf,image/*"
	multiple
	onFilesPicked={(files) => upload(files)}
	class="rounded-md border border-dashed data-[drop-target]:border-primary"
>
	{#snippet children({ dragging })}
		{dragging ? 'Drop the files' : 'Drop files here, or press to choose'}
	{/snippet}
</Dropzone>
```

## Usage guidelines

- Read picked files from `onFilesPicked: (files: File[]) => void`. It fires for the file
  picker, a drop, and a clipboard paste while the zone is focused, after filtering by `accept`.
- `accept` is forwarded to the native input and also filters dropped/pasted files (the native
  picker cannot enforce `accept` on drop). Files with an empty MIME type only match extension
  tokens (`.ext`), so include the extensions you care about alongside MIME types.
- Directory drops are excluded when the browser exposes `webkitGetAsEntry`; otherwise the
  drop falls back to `dataTransfer.files` as before.
- `multiple` lets the user give more than one file. With `false`, the component sends only the first file.
- Style interaction state with `data-drop-target`, `data-focus-visible`, `data-hovered`, `data-pressed`
  and `data-disabled`. The `children` snippet also receives `{ dragging, hovered, focused,
focusVisible, disabled }`.
- Feed `announcement` with a short result message (e.g. `"2 files added"`) so screen
  reader users hear the outcome of a drop, which does not move focus on its own.

## API reference

`Dropzone` supports:

- `disabled?: boolean`
- `accept?: string`
- `multiple?: boolean`
- `onFiles?: (files: File[], data?: DataTransfer) => void`: all of the files, before `accept` and `multiple` apply
- `onFilesPicked?: (files: File[]) => void`
- `onFilesRejected?: (files: File[]) => void`: the files that `accept` does not take
- `announcement?: string`
- `element?: HTMLButtonElement | null`
- `children?: Snippet<[DropzoneRenderState]>`
- `...restProps: HTMLButtonAttributes`

## Accessibility

- The drop surface is a native `<button type="button">`, so it is reachable by Tab and
  activatable with Enter/Space, which opens the file picker. This is the keyboard path that
  drag-and-drop alone cannot provide.
- `aria-label` gives the zone its name. The `aria-labelledby` and `aria-describedby` attributes also go through the other props.
- `data-focus-visible` follows the shared modality contract and only appears for keyboard or
  virtual focus.
- The component puts `announcement` in a hidden `role="status" aria-live="polite"` region.
- The hidden file input is removed from the tab order (`tabindex="-1"`, `aria-hidden`) so the
  button is the single focus stop.
