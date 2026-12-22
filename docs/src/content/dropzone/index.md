---
title: Dropzone
description: An accessible drop surface for files in Svelte. The user drops files, pastes them, or opens the picker with a press or the keyboard, and you get the native File objects.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import api from './api.json';
</script>

# Dropzone

`Dropzone` is a button that also takes files from a drop and from a paste. It gives you the native `File` objects, and keeps nothing.

<Demo source={heroSource}><Hero /></Demo>

For a list of files with uploads, errors and previews, use [FileUpload](/docs/file-upload).

## Anatomy

```svelte
<script>
	import { Dropzone } from '@human-kit/ui';
</script>

<Dropzone accept="image/*,.pdf" multiple onFilesPicked={(files) => save(files)}>
	{#snippet children({ dragging })}
		{dragging ? 'Drop the files' : 'Choose files, or drop them here'}
	{/snippet}
</Dropzone>
```

## Files

- `onFilesPicked` receives the files that agree with `accept`, from the picker, a drop or a paste.
- `onFilesRejected` receives the other ones.
- With no `multiple`, you receive only the first file.
- `onFiles` receives all of the files of one action, before `accept` and `multiple` apply. Use it for rules of your own. For a drop, its second argument has the data of the drop.

Some systems give no MIME type for a file that the user drops. Put the extension in `accept` too: `image/*,.pdf`.

A folder that the user drops is not a file, and the component does not send it.

## Style

The snippet receives `dragging`, `hovered`, `focused`, `focusVisible` and `disabled`. The same states are data attributes, for example `data-drop-target`.

## Accessibility

- The surface is a native button. `Enter` and `Space` open the picker, thus a drag is not the only way.
- Give it text, or an `aria-label`.
- A drop does not move the focus. Put the result in `announcement`, and a screen reader reads it.

## API reference

<ApiReference api={api} />
