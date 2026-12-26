# FileUpload

## Description

`FileUpload` is a list of files that the user adds, with the upload of each one. It has limits with reasons, progress, retry, previews, folders, paste and a value for a form. You give the function that sends a file: the library sends nothing.

## Anatomy

- `FileUpload.Root`
- `FileUpload.Dropzone`
- `FileUpload.Trigger`
- `FileUpload.Rejections`
- `FileUpload.List`
- `FileUpload.Item`
- `FileUpload.Preview`
- `FileUpload.ItemStatus`
- `FileUpload.Progress`
- `FileUpload.Retry`
- `FileUpload.Cancel`
- `FileUpload.Remove`

```svelte
<FileUpload.Root {upload} accept="image/*" maxSize={5_000_000}>
	<FileUpload.Dropzone>Choose files, or drop them here</FileUpload.Dropzone>
	<FileUpload.Rejections />
	<FileUpload.List>
		{#snippet children(file)}
			<FileUpload.Item {file}>
				<FileUpload.Preview />
				{file.name}
				<FileUpload.ItemStatus />
				<FileUpload.Progress />
				<FileUpload.Retry>Retry</FileUpload.Retry>
				<FileUpload.Remove>Remove</FileUpload.Remove>
			</FileUpload.Item>
		{/snippet}
	</FileUpload.List>
</FileUpload.Root>
```

## Usage guidelines

- Return the address of the file from `upload`, or an object with a `url`. Throw an error when it fails.
- Give the `signal` to your request, thus it stops when the user removes the file.
- Put the files that are on the server in `files` or `defaultFiles`, each with an `id`, a `name` and a `url`.
- Do the checks on your server too. A user can go around the limits of a page.
- Use `Dropzone` when you need only the surface.

## Behavior

- `accept`, `maxSize`, `maxFiles` and `validate` apply to the picker, a drop and a paste.
- With no `upload`, the form sends the files. With `upload`, the form sends the `url` of each file that is done.
- A cancel keeps the file in the list, and a removal does not. A late answer is dropped.
- A drop with folders gives all of the files in them. `path` is the place in the folder.
- A reset of the form goes back to `defaultFiles`.

## Accessibility

- The drop surface is a native button, thus a drag is not the only way.
- Each button has the name of its file. The progress is a `progressbar`.
- The new files, the reasons, the errors and the end of the uploads are announced. The steps of the progress are not.
- After a removal, the focus goes to the next file, to the one before, or to the picker.

## API reference

- `FileUpload.Root`: `files?` (bindable), `defaultFiles?`, `upload?`, `autoUpload?`, `concurrency?`, `accept?`, `maxSize?`, `maxFiles?`, `validate?`, `disabled?`, `name?`, `getValue?`, `pasteAnywhere?`, `onFilesChange?`, `onReject?`, `onRemove?`, `onUploadEnd?`, `element?` (bindable)
- `FileUpload.Trigger`: `directory?`, `capture?`, `disabled?`, `element?` (bindable)
- `FileUpload.List`: `children: Snippet<[file]>`, `element?` (bindable)
- `FileUpload.Item`: `file`, `children?`, `element?` (bindable)
- `FileUpload.Rejections`: `children?: Snippet<[rejection]>`, `itemClass?`, `element?` (bindable)
- `FileUpload.Preview`, `ItemStatus`, `Progress`, `Retry`, `Cancel`, `Remove`: `children?`, `element?` (bindable)
- `formatFileSize(bytes, locale?)`: a size as text
