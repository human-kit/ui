<script lang="ts">
	/** The panel of the note of a cell: a field to write, or the text to read. */
	import * as Button from '../../button/index.parts.js';
	import * as Popover from '../../popover/index.parts.js';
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
	let field = $state<HTMLTextAreaElement | null>(null);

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
		cell?.focus({ preventScroll: true });
	}
	function save(text: string) {
		note?.save(text.trim());
		close();
	}
	$effect(() => {
		if (note?.editing) field?.focus();
	});
</script>

<!-- A list of one: the panel that closes keeps its note. -->
{#each note ? [note] : [] as current (current)}
	<!-- An own Root: the grid can be in a popover of the app, and this panel must not join it. -->
	<Popover.Root open triggerRef={current.cell} onOpenChange={(open) => !open && close()}>
		<Popover.Content
			class="hkg-note"
			placement="bottom-start"
			nonModal
			aria-label={current.words.title}
		>
			{#if current.editing}
				<TextArea
					bind:value={draft}
					bind:element={field}
					class="hkg-note-field"
					aria-label={current.words.title}
					rows={3}
					onkeydown={(event: KeyboardEvent) => {
						if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) save(draft);
					}}
				/>
				<div class="hkg-note-actions">
					{#if current.text}
						<Button.Root class="hkg-note-button" onclick={() => save('')}>
							{current.words.remove}
						</Button.Root>
					{/if}
					<Button.Root class="hkg-note-button" onclick={() => save(draft)}>
						{current.words.save}
					</Button.Root>
				</div>
			{:else}
				<div class="hkg-note-text">{current.text}</div>
			{/if}
		</Popover.Content>
	</Popover.Root>
{/each}

<style>
	:global(:where(.hkg-note)) {
		display: grid;
		gap: 8px;
		width: min(260px, 90vw);
		padding: 8px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.2);
		z-index: 2147483646;
	}
	:global(:where(.hkg-note-field)) {
		box-sizing: border-box;
		width: 100%;
		padding: 6px 8px;
		border: 1px solid color-mix(in srgb, CanvasText 30%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
		font: inherit;
		resize: vertical;
	}
	.hkg-note-text {
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.hkg-note-actions {
		display: flex;
		justify-content: flex-end;
		gap: 8px;
	}
	:global(:where(.hkg-note-button)) {
		min-height: 32px;
		padding: 4px 12px;
		border: 1px solid color-mix(in srgb, CanvasText 30%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
		font: inherit;
		cursor: pointer;
	}
</style>
