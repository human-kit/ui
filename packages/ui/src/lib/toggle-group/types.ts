import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type {
	ToggleGroupContext,
	ToggleGroupOrientation,
	ToggleGroupSelectionMode,
	ToggleGroupValue
} from './root/context.svelte.js';

export type {
	ToggleGroupContext,
	ToggleGroupOrientation,
	ToggleGroupSelectionMode,
	ToggleGroupValue
} from './root/context.svelte.js';

export type ToggleGroupRootProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
	/**
	 * The selected values. When you give this prop, it is the source of truth, with `bind:value` or
	 * without it. The component writes each change here and reports it through `onChange`.
	 *
	 * Without a binding, that write stays local, and the group follows the parent when it sends a
	 * different content. A new array with the same content is no change. To refuse a change of the
	 * user, use `bind:value` and write the old value back.
	 */
	value?: ToggleGroupValue[];
	/** The selected values at the start, for when you give no `value`. */
	defaultValue?: ToggleGroupValue[];
	onChange?: (value: ToggleGroupValue[]) => void;
	/** @default 'single' */
	selectionMode?: ToggleGroupSelectionMode;
	/** @default false */
	disabled?: boolean;
	/** @default 'horizontal' */
	orientation?: ToggleGroupOrientation;
	/** @default false */
	disallowEmptySelection?: boolean;
	children?: Snippet;
	class?: string;
	id?: string;
	element?: HTMLDivElement | null;
	context?: ToggleGroupContext;
};
