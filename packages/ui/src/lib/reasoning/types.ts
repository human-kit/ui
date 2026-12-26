import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';

export type { ReasoningContext } from './root/context.js';

/** The status of a step. */
export type ReasoningStepStatus = 'pending' | 'running' | 'done' | 'error';

/** A source or a citation of the run or of a step. */
export type ReasoningSource = {
	/** The title of the source, such as the title of the page. */
	title: string;
	/** The address of the source. */
	url: string;
	/** The address of a small icon of the source, for your markup. */
	favicon?: string;
};

type OpenProps = {
	/** The open state. By default it goes in the two directions: use `bind:open`. */
	open?: boolean;
	/** The open state at the start, for when you give no `open`. */
	defaultOpen?: boolean;
	/**
	 * Give your own code full control of the open state. The component stops to write back to
	 * `open`, and it reports only through `onOpenChange`.
	 */
	controlledOpen?: boolean;
	/** Called with the new open state when it changes. */
	onOpenChange?: (open: boolean) => void;
};

export type ReasoningRootProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> &
	OpenProps & {
		/**
		 * The agent thinks. The trigger shimmers and counts the time, and the content follows the
		 * new text. When it goes off, the elapsed time stops, and a screen reader hears it once.
		 * @default false
		 */
		streaming?: boolean;
		/**
		 * Opens the content when `streaming` comes on.
		 * @default false
		 */
		autoOpen?: boolean;
		/**
		 * Closes the content `collapseDelay` milliseconds after `streaming` goes off. When the user
		 * opens or closes the content during the run, the content stays as the user set it. It stays
		 * open after a scroll up or a press on a control in it, and with a text selection in it. It
		 * also stays open when the user opened it by hand before the run. While the focus is in the
		 * content, the close waits until the focus leaves.
		 * @default false
		 */
		autoCollapse?: boolean;
		/**
		 * The time between the end of the run and the close of `autoCollapse`, in milliseconds.
		 * @default 1000
		 */
		collapseDelay?: number;
		/** Stops the trigger. It cannot open or close the content. */
		disabled?: boolean;
		/** The parts of the reasoning. */
		children?: Snippet;
		/** The CSS class names of the element. */
		class?: string;
		/** The id of the root. The ids of the trigger and of the content come from it. */
		id?: string;
		/** The root element. Use `bind:element` to read it. */
		element?: HTMLDivElement | null;
	};

export type ReasoningTriggerState = {
	/** The agent thinks. */
	streaming: boolean;
	/** The content is open. */
	open: boolean;
	/** The label of the last step with the `running` status, or `undefined`. */
	label: string | undefined;
};

export type ReasoningTriggerProps = Omit<
	HTMLButtonAttributes,
	'children' | 'class' | 'type' | 'disabled' | 'aria-expanded' | 'aria-controls'
> & {
	/**
	 * The status line, such as "Thinking" or "Thought for 12s". Use `Shimmer.Text` and
	 * `Shimmer.Elapsed` in it. It gets the state of the run and the label of the running step.
	 */
	children?: Snippet<[ReasoningTriggerState]>;
	/**
	 * The time of one pass of the sweep, in milliseconds, as `--shimmer-duration`.
	 * @default 2000
	 */
	duration?: number;
	/** The CSS class names of the button. */
	class?: string;
	/** The button. Use `bind:element` to read it. */
	element?: HTMLButtonElement | null;
};

export type ReasoningContentProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'hidden'
> & {
	/**
	 * The distance from the bottom, in pixels, that still counts as the bottom. While the run
	 * streams, a scroll up stops the follow, also inside this distance.
	 * @default 8
	 */
	threshold?: number;
	/** Called when the content comes to the bottom, or goes away from it. */
	onAtBottomChange?: (atBottom: boolean) => void;
	/**
	 * Keep the closed content in the DOM, and hidden. It is on by default: the steps in it then
	 * give the label of the running step to the trigger, and the scroll position stays.
	 * @default true
	 */
	forceMount?: boolean;
	/** The text of the reasoning, and the steps. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The content element. Use `bind:element` to read it. */
	element?: HTMLDivElement | null;
};

export type ReasoningJumpToLatestProps = Omit<
	HTMLButtonAttributes,
	'children' | 'class' | 'type'
> & {
	/** The text of the button, such as "Jump to latest". */
	children?: Snippet;
	/** The CSS class names of the button. */
	class?: string;
	/** The button. Use `bind:element` to read it. */
	element?: HTMLButtonElement | null;
};

export type ReasoningStepsProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> & {
	/**
	 * The arrow keys go back to the first step trigger after the last one.
	 * @default true
	 */
	loop?: boolean;
	/** The steps. Use a keyed `{#each}` block. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The list element. Use `bind:element` to read it. */
	element?: HTMLDivElement | null;
};

export type ReasoningStepState = {
	/** The kind of the step, such as `search` or `tool`. */
	kind: string | undefined;
	/** The status of the step. */
	status: ReasoningStepStatus;
	/** The label of the step. */
	label: string;
	/** The time of the step in milliseconds, from `duration` or from `startedAt` and `endedAt`. */
	duration: number | undefined;
	/** The detail of the step is open. */
	open: boolean;
};

export type ReasoningStepProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> &
	OpenProps & {
		/**
		 * The kind of the step. Usual values are `thinking`, `search`, `tool`, `read` and `code`. Any
		 * text is correct.
		 */
		kind?: string;
		/**
		 * The status of the step.
		 * @default 'done'
		 */
		status?: ReasoningStepStatus;
		/** The label of the step, such as "Searching the web". */
		label?: string;
		/** The time of the step, in milliseconds. */
		duration?: number;
		/** The start of the step, as a `Date` or a time in milliseconds. */
		startedAt?: Date | number;
		/** The end of the step, as a `Date` or a time in milliseconds. */
		endedAt?: Date | number;
		/** Called when the user pushes `Reasoning.StepRetry` on a step with the `error` status. */
		onRetry?: () => void;
		/** The parts of the step. It gets the state of the step. */
		children?: Snippet<[ReasoningStepState]>;
		/** The CSS class names of the element. */
		class?: string;
		/** The id of the element. The ids of its trigger and of its panel come from it. */
		id?: string;
		/** The step element. Use `bind:element` to read it. */
		element?: HTMLDivElement | null;
	};

export type ReasoningStepLabelProps = Omit<
	HTMLAttributes<HTMLSpanElement>,
	'children' | 'class'
> & {
	/** The content in place of the `label` of the step. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The label element. Use `bind:element` to read it. */
	element?: HTMLSpanElement | null;
};

export type ReasoningStepTriggerProps = Omit<
	HTMLButtonAttributes,
	'children' | 'class' | 'type' | 'disabled' | 'aria-expanded' | 'aria-controls'
> & {
	/** The content of the button. */
	children?: Snippet;
	/** The CSS class names of the button. */
	class?: string;
	/** The button. Use `bind:element` to read it. */
	element?: HTMLButtonElement | null;
};

export type ReasoningStepContentProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'hidden'
> & {
	/** Keep the closed detail in the DOM, and hidden. */
	forceMount?: boolean;
	/** The detail. */
	children?: Snippet;
	/** The CSS class names of the element. */
	class?: string;
	/** The detail element. Use `bind:element` to read it. */
	element?: HTMLDivElement | null;
};

type StepBlockProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> &
	OpenProps & {
		/** The text of the block, such as the arguments or the result of a tool call. */
		value?: string;
		/** Called with `value` when the user pushes `Reasoning.StepCopy`. Write it to the clipboard. */
		onCopy?: (value: string) => void;
		/** `Reasoning.StepTrigger`, `Reasoning.StepCopy` and `Reasoning.StepContent`. */
		children?: Snippet;
		/** The CSS class names of the element. */
		class?: string;
		/** The id of the element. The ids of its trigger and of its panel come from it. */
		id?: string;
		/** The block element. Use `bind:element` to read it. */
		element?: HTMLDivElement | null;
	};

export type ReasoningStepInputProps = StepBlockProps;

export type ReasoningStepOutputProps = StepBlockProps;

export type ReasoningStepCopyProps = Omit<HTMLButtonAttributes, 'children' | 'class' | 'type'> & {
	/** The text of the button, such as "Copy". */
	children?: Snippet;
	/** The CSS class names of the button. */
	class?: string;
	/** The button. Use `bind:element` to read it. */
	element?: HTMLButtonElement | null;
};

export type ReasoningStepRetryProps = Omit<HTMLButtonAttributes, 'children' | 'class' | 'type'> & {
	/** The text of the button, such as "Retry". */
	children?: Snippet;
	/** The CSS class names of the button. */
	class?: string;
	/** The button. Use `bind:element` to read it. */
	element?: HTMLButtonElement | null;
};

export type ReasoningSourcesState = {
	/** The sources. */
	sources: ReasoningSource[];
	/** The number of sources. */
	count: number;
	/** The list is open. */
	open: boolean;
};

export type ReasoningSourcesProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class'> &
	OpenProps & {
		/** The sources of the run or of the step. */
		sources?: ReasoningSource[];
		/** `Reasoning.SourcesTrigger` and `Reasoning.SourcesContent`. */
		children?: Snippet;
		/** The CSS class names of the element. */
		class?: string;
		/** The id of the element. The ids of its trigger and of its panel come from it. */
		id?: string;
		/** The sources element. Use `bind:element` to read it. */
		element?: HTMLDivElement | null;
	};

export type ReasoningSourcesTriggerProps = Omit<
	HTMLButtonAttributes,
	'children' | 'class' | 'type' | 'disabled' | 'aria-expanded' | 'aria-controls'
> & {
	/** The row of chips, such as the icons of the sources and their count. */
	children?: Snippet<[ReasoningSourcesState]>;
	/** The CSS class names of the button. */
	class?: string;
	/** The button. Use `bind:element` to read it. */
	element?: HTMLButtonElement | null;
};

export type ReasoningSourcesContentProps = Omit<
	HTMLAttributes<HTMLDivElement>,
	'children' | 'class' | 'hidden'
> & {
	/** Keep the closed list in the DOM, and hidden. */
	forceMount?: boolean;
	/** The list of the sources. */
	children?: Snippet<[ReasoningSourcesState]>;
	/** The CSS class names of the element. */
	class?: string;
	/** The list element. Use `bind:element` to read it. */
	element?: HTMLDivElement | null;
};
