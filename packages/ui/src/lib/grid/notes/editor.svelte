<script lang="ts">
	/** The panel of the note of a cell: a field to write, or the text to read. */
	import { tick } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import * as Popover from '../../popover/index.parts.js';
	import Sheet from '../parts/sheet.svelte';
	import TextArea from '../../textarea/textarea.svelte';
	import type { NoteMessages } from './messages.js';

	type Note = {
		cell: HTMLElement;
		text: string;
		editing: boolean;
		words: NoteMessages;
		save(text: string): void;
	};
	let note = $state.raw<Note | undefined>();
	let draft = $state('');

	export function show(next: Note) {
		draft = next.text;
		note = next;
	}
	export function hide(onlyRead = false) {
		if (!onlyRead || !note?.editing) note = undefined;
	}

	function close() {
		const cell = note?.editing ? note.cell : undefined;
		note = undefined;
		// After the panel is gone: it holds the focus until then.
		void tick().then(() => cell?.focus({ preventScroll: true }));
	}
	function save(text: string) {
		note?.save(text.trim());
		close();
	}
</script>

<!-- A list of one: the panel that closes keeps its note. -->
{#each note ? [note] : [] as current (current)}
	{#if current.editing}
		<Sheet
			open
			anchor={current.cell}
			title={current.words.title}
			close={current.words.cancel}
			type
			onclose={close}
			data-grid-note
		>
			<TextArea
				bind:value={draft}
				class="hkg-in"
				aria-label={current.words.title}
				rows={3}
				onkeydown={(event: KeyboardEvent) => {
					if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) save(draft);
				}}
			/>
			<div class="hkg-row hkg-end">
				{#if current.text}
					<Button.Root class="hkg-btn" onclick={() => save('')}>{current.words.remove}</Button.Root>
				{/if}
				<Button.Root class="hkg-btn" data-primary onclick={() => save(draft)}>
					{current.words.save}
				</Button.Root>
			</div>
		</Sheet>
	{:else}
		<!-- An own Root: the grid can be in a popover of the app, and this panel must not join it. -->
		<Popover.Root open triggerRef={current.cell} onOpenChange={(open) => !open && close()}>
			<Popover.Content
				class="hkg-tip"
				placement="bottom-start"
				nonModal
				aria-label={current.words.title}
			>
				{current.text}
			</Popover.Content>
		</Popover.Root>
	{/if}
{/each}
