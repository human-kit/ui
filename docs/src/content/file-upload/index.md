---
title: FileUpload
description: An accessible file upload for Svelte. A list of files with progress, errors, retry, limits, previews, folders and paste. You give the function that sends a file.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import FormDemo from './demos/form.svelte';
	import formSource from './demos/form.svelte?highlight';
	import api from './api.json';
</script>

# FileUpload

`FileUpload` lets the user add files, shows the upload of each one, and gives their addresses to a form. The library sends nothing: you give the function that sends one file.

In this demo, the first upload of a PDF file fails.

<Demo source={heroSource}><Hero /></Demo>

For only the drop surface, with no list and no uploads, use a [Dropzone](/docs/dropzone).

## Anatomy

```svelte
<script>
	import { FileUpload } from '@human-kit/ui';
</script>

<FileUpload.Root {upload} accept="image/*" maxSize={5_000_000} maxFiles={5}>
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
				<FileUpload.Cancel>Cancel</FileUpload.Cancel>
				<FileUpload.Remove>Remove</FileUpload.Remove>
			</FileUpload.Item>
		{/snippet}
	</FileUpload.List>
</FileUpload.Root>
```

- `FileUpload.Dropzone` is the drop surface and a button that opens the picker.
- `FileUpload.Trigger` is a button for the picker with no drop surface. With `directory` it takes a folder, and with `capture` it opens the camera of a phone.
- `Retry`, `Cancel` and `Progress` show only when the file has that state.

## The upload function

`upload` receives one file. Return its address, or an object with a `url`. The full answer is in `result` of the file.

```ts
async function upload(file, { signal }) {
	const body = new FormData();
	body.append('file', file);
	const answer = await fetch('/api/files', { method: 'POST', body, signal });
	if (!answer.ok) throw new Error('The server refused the file');
	return answer.json(); // { url: '/files/photo.jpg' }
}
```

- Give `signal` to `fetch`. The request then stops when the user cancels or removes the file.
- Throw an error when the upload fails. The file then shows `FileUpload.Retry`.
- Call `onProgress` with a number from 0 to 1. `fetch` cannot tell the progress of an upload, and `XMLHttpRequest` can. With no call, the progress bar has no value.

Three files upload at the same time. Change it with `concurrency`. With `autoUpload={false}`, the files wait for `start` in the snippet of the root.

## Limits

`accept`, `maxSize` and `maxFiles` apply to the picker, a drop and a paste. `validate` is for a check of your own: return the reason, or nothing.

```svelte
<FileUpload.Root
	maxFiles={5}
	validate={(file) => (file.name.length > 80 ? `The name of ${file.name} is too long` : null)}
/>
```

`FileUpload.Rejections` shows each file that the component did not take, with the reason. The user hears the reasons too. Do the same checks on your server.

With `maxFiles={1}`, a new file replaces the present one.

## In a form

Give a `name` to the root. A file that is on the server then sends its `url` in the form. Set `getValue` to send something else, such as an id.

With no `upload`, the form sends the files itself, as a file input does. Use this with `enctype="multipart/form-data"`.

<Demo source={formSource}><FormDemo /></Demo>

Put the files that are already on the server in `files` or `defaultFiles`, each with an `id`, a `name` and a `url`. `onRemove` tells you which one the user removed.

## Folders and paste

A drop can have folders: the component takes all of the files in them. `path` is the place of the file in the folder.

A paste works when the focus is in the component. With `pasteAnywhere`, it works on all of the page.

## Previews

`FileUpload.Preview` shows an image. Its children show for all of the other files. It gives the memory of the image back when the file goes away.

For a preview of your own, each file in the snippet has `file` or `url`.

## Accessibility

- A keyboard user opens the picker with `Enter` or `Space` on the drop surface. A drag is never the only way.
- Each button has the name of its file, for example "Remove photo.jpg", in the language of the `LocaleProvider`.
- A screen reader hears which files came, and why the component did not take a file. It also hears each error and the end of the uploads, but not each step of the progress.
- After a removal, the focus goes to the next file, then to the one before, and then to the picker.
- The progress of a file is a `progressbar` with the name of the file.

## API reference

<ApiReference api={api} />
