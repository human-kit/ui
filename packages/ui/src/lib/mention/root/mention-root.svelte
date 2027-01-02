<!-- The item type is free: an `any` default lets a snippet read the fields of its item. -->
<!-- eslint-disable-next-line @typescript-eslint/no-explicit-any -->
<script lang="ts" generics="T = any">
	import { onDestroy, untrack, type Snippet } from 'svelte';
	import {
		MentionController,
		type MentionSelectDetails,
		type MentionTrigger
	} from '../core/controller.svelte.js';
	import { browser } from '../../internal/environment.js';
	import { renderTwice } from '../../primitives/render-twice.js';
	import { setMentionContext, type MentionContext, type MentionTextFieldState } from './context.js';

	type MentionRootProps = {
		/** A stable id, from which the component makes its internal ARIA ids. Give one on a server. */
		id?: string;
		/**
		 * The triggers. Each one has a string, its rules and its suggestions. More than one trigger
		 * can be in the same field, for example `@` for people and `#` for topics.
		 * @default [{ char: '@' }]
		 */
		triggers?: MentionTrigger<T>[];
		/**
		 * The wait before a function of `items` gets a new query, in milliseconds. A trigger can
		 * replace it with its own `debounce`. An array of `items` does not wait.
		 * @default 150
		 */
		debounce?: number;
		/**
		 * Puts a space after the token that the user picks. When a space is already there, the caret
		 * moves after it.
		 * @default true
		 */
		insertSpace?: boolean;
		/**
		 * The arrow keys move from the last option to the first, and from the first to the last.
		 * @default true
		 */
		loop?: boolean;
		/**
		 * Makes the first option active each time the suggestions change. Then `Enter` picks it.
		 * @default true
		 */
		autoHighlight?: boolean;
		/**
		 * The point that the suggestions open at. `trigger` keeps them at the trigger while the user
		 * types the query. `caret` moves them with the caret.
		 * @default 'trigger'
		 */
		anchor?: 'trigger' | 'caret';
		/**
		 * Stops the suggestions. The field stays editable.
		 * @default false
		 */
		disabled?: boolean;
		/** Tells if the suggestions show. Read it with `bind:open`. A write has no effect. */
		open?: boolean;
		/** The component calls it after it inserts the token of a picked option. */
		onSelect?: (details: MentionSelectDetails<T>) => void;
		/** The component calls it when the suggestions open or close. */
		onOpenChange?: (open: boolean) => void;
		/** The component calls it when the trigger or the query at the caret changes. */
		onQueryChange?: (match: { trigger: string; query: string } | null) => void;
		/** The field and the popup. */
		children?: Snippet;
	};

	let {
		id: rootId,
		triggers = [{ char: '@' }],
		debounce = 150,
		insertSpace = true,
		loop = true,
		autoHighlight = true,
		anchor = 'trigger',
		disabled = false,
		open = $bindable(false),
		onSelect,
		onOpenChange,
		onQueryChange,
		children
	}: MentionRootProps = $props();

	const generatedId = $props.id();
	const instanceId = untrack(() => rootId) ?? generatedId;

	const controller = new MentionController<T>(() => ({
		instanceId,
		triggers,
		debounce,
		insertSpace,
		loop,
		autoHighlight,
		anchor,
		disabled,
		onSelect,
		onQueryChange,
		onOpenChange: (next) => {
			open = next;
			onOpenChange?.(next);
		}
	}));

	let textField = $state.raw<MentionTextFieldState | null>(null);
	let fieldAwaited = false;

	const ctx: MentionContext = {
		instanceId,
		controller,
		get triggerChars() {
			return triggers.map((trigger) => trigger.char);
		},
		get textField() {
			return textField;
		},
		setTextField(field) {
			textField = field;
		}
	};
	if (!browser) ctx.awaitTextField = () => (fieldAwaited = true);

	setMentionContext(ctx);

	$effect(() => {
		if (disabled) untrack(() => controller.close());
	});

	// The items can come after the trigger: a list that loads, or a new member of the chat.
	$effect(() => controller.refresh());

	onDestroy(() => controller.destroy());

	// The field can come after the part that shows its text: the server then renders again.
	const render = browser ? parts : renderTwice(parts, () => fieldAwaited && textField !== null);
</script>

{#snippet parts()}
	{@render children?.()}
{/snippet}

{@render render()}
