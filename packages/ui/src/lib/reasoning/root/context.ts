import { getContext, setContext } from 'svelte';
import type { ReasoningSource, ReasoningStepStatus } from '../types.js';

const KEY = Symbol('reasoning');
const STEP_KEY = Symbol('reasoning-step');
const BLOCK_KEY = Symbol('reasoning-step-block');
const SOURCES_KEY = Symbol('reasoning-sources');

/** A step that runs, for the label of the trigger. */
export type ReasoningRunningStep = { readonly label: string };

/** The scroll element of `Reasoning.Content`, for `Reasoning.JumpToLatest`. */
export type ReasoningScroller = {
	readonly element: HTMLElement | null;
	jumpToLatest: () => void;
	/** The user reads the content: `autoCollapse` does not close it. */
	readonly reading?: boolean;
};

export type ReasoningContext = {
	/** The agent thinks. */
	readonly streaming: boolean;
	/** The content is open. */
	readonly open: boolean;
	/** The user asks for less motion (`prefers-reduced-motion: reduce`). Always off on the server. */
	readonly reducedMotion: boolean;
	/** The label of the last step with the `running` status, or `undefined`. */
	readonly label: string | undefined;
	/** The content shows its end: new text scrolls into view. */
	readonly atBottom: boolean;
	/** Opens or closes the content, as the user does. */
	setOpen: (open: boolean) => void;
	/** Scrolls the content to its end, and follows the new text again. */
	jumpToLatest: () => void;
	/** Adds a running step. Returns the function that removes it. */
	addRunningStep: (step: ReasoningRunningStep) => () => void;
	/** Connects the content. Returns the function that disconnects it. */
	connectScroller: (scroller: ReasoningScroller) => () => void;
	/** Sets `atBottom`, from the content. */
	setAtBottom: (atBottom: boolean) => void;
};

export type ReasoningStepContext = {
	readonly status: ReasoningStepStatus;
	readonly kind: string | undefined;
	readonly label: string;
	retry: () => void;
};

export type ReasoningStepBlockContext = {
	readonly value: string;
	copy: () => void;
};

export type ReasoningSourcesContext = {
	readonly sources: ReasoningSource[];
	readonly count: number;
	readonly open: boolean;
};

export function setReasoningContext(context: ReasoningContext) {
	setContext(KEY, context);
}

export function getReasoningContext(): ReasoningContext | undefined {
	return getContext<ReasoningContext | undefined>(KEY);
}

export function useReasoningContext(part = 'Reasoning'): ReasoningContext {
	const context = getReasoningContext();
	if (!context) {
		throw new Error(`${part} must be used within Reasoning.Root.`);
	}
	return context;
}

export function setReasoningStepContext(context: ReasoningStepContext) {
	setContext(STEP_KEY, context);
}

export function getReasoningStepContext(): ReasoningStepContext | undefined {
	return getContext<ReasoningStepContext | undefined>(STEP_KEY);
}

export function useReasoningStepContext(part: string): ReasoningStepContext {
	const context = getReasoningStepContext();
	if (!context) {
		throw new Error(`${part} must be used within Reasoning.Step.`);
	}
	return context;
}

export function setReasoningStepBlockContext(context: ReasoningStepBlockContext | undefined) {
	setContext(BLOCK_KEY, context);
}

export function getReasoningStepBlockContext(): ReasoningStepBlockContext | undefined {
	return getContext<ReasoningStepBlockContext | undefined>(BLOCK_KEY);
}

export function setReasoningSourcesContext(context: ReasoningSourcesContext) {
	setContext(SOURCES_KEY, context);
}

export function useReasoningSourcesContext(part: string): ReasoningSourcesContext {
	const context = getContext<ReasoningSourcesContext | undefined>(SOURCES_KEY);
	if (!context) {
		throw new Error(`${part} must be used within Reasoning.Sources.`);
	}
	return context;
}
