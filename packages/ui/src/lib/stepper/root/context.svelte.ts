import { getContext, setContext, tick } from 'svelte';
import { isComposingKey } from '../../internal/composition.js';
import {
	STEPPER_ALL_COMPLETED,
	STEPPER_CHECK,
	STEPPER_COMPLETED,
	STEPPER_ERROR,
	STEPPER_OPTIONAL,
	STEPPER_STEP,
	localize
} from '../../internal/localized-strings.js';
import { isRtl } from '../../internal/rtl.js';
import { getFocusableElements } from '../../primitives/focus-trap.js';
import { onFormReset } from '../../primitives/form-reset.js';
import { focusWithModality, getInteractionModality } from '../../primitives/input-modality.js';
import { announcePolite } from '../../primitives/live-announcer.js';

const ROOT_KEY = Symbol('stepper');
const STEP_KEY = Symbol('stepper-step');
const EXIT_STYLES = ['position', 'width', 'marginLeft', 'marginTop'] as const;
const INVALID_FIELD = ':invalid:not(fieldset, form)';

export type StepperValue = string | number;
export type StepperOrientation = 'horizontal' | 'vertical';
export type StepperStepState = 'upcoming' | 'current' | 'completed';
export type StepperFocusTarget = 'panel' | 'field' | 'none';
export type StepperChangeReason = 'next' | 'previous' | 'trigger' | 'api' | 'reset' | 'removed';

export type StepperChangeDetails = {
	/** What caused the change. */
	reason: StepperChangeReason;
	/** Stops the change: the current step stays. */
	cancel: () => void;
	/** Whether `cancel` ran. */
	readonly isCanceled: boolean;
};

/** `false` or a message keeps the user in the step. All of the other values let the user go on. */
export type StepperValidation = boolean | string | void;

/**
 * The check of a step. The `signal` aborts when the user goes back or when the stepper goes away
 * before the answer.
 */
export type StepperValidate = (options: {
	signal: AbortSignal;
}) => StepperValidation | Promise<StepperValidation>;

/**
 * The texts of the stepper. A screen reader reads `completed`, `invalid` and `optional` with a step.
 * It says `step` after a move and `all-completed` at the end. `failed` is the message of a check that
 * returns `false`.
 */
export type StepperTextKey =
	'completed' | 'invalid' | 'optional' | 'step' | 'all-completed' | 'failed';

export type StepperTextDetails = {
	/** Which text it is. */
	key: StepperTextKey;
	/** The value of the step. */
	value: StepperValue;
	/** The position of the step, from 0. */
	index: number;
	/** The number of steps. */
	count: number;
};

const TEXTS = {
	completed: STEPPER_COMPLETED,
	invalid: STEPPER_ERROR,
	optional: STEPPER_OPTIONAL,
	step: STEPPER_STEP,
	'all-completed': STEPPER_ALL_COMPLETED,
	failed: STEPPER_CHECK
};

export type StepperHelpers = {
	/** Checks the current step and goes to the next one, or completes the last one. */
	next: () => Promise<boolean>;
	/** Goes to the step before, with no check. */
	previous: () => Promise<boolean>;
	/** Goes past an optional step with no check. The last step is then completed. */
	skip: () => Promise<boolean>;
	/** Goes to a step, with the same rules as its trigger. */
	goTo: (value: StepperValue) => Promise<boolean>;
	/** Goes back to the start and forgets the completed steps. */
	reset: () => void;
	/** The value of the current step. */
	readonly value: StepperValue | null;
	/** The position of the current step, from 0. */
	readonly index: number;
	/** The number of steps. */
	readonly count: number;
	readonly isFirst: boolean;
	readonly isLast: boolean;
	/** True while the check of a step waits for its answer. */
	readonly isPending: boolean;
	/** True when each step that is not optional is complete. */
	readonly isComplete: boolean;
	/** The part of the steps that is complete, from 0 to 100. */
	readonly progress: number;
	/** The message of the current step, when its check failed. */
	readonly error: string | null;
};

type RootOptions = {
	readonly id: string;
	readonly locale: string | undefined;
	readonly value: StepperValue | undefined;
	readonly completed: StepperValue[];
	readonly linear: boolean;
	readonly orientation: StepperOrientation;
	readonly disabled: boolean;
	readonly focusTarget: StepperFocusTarget;
	setValue: (value: StepperValue) => void;
	setCompleted: (completed: StepperValue[]) => void;
	onChange: (value: StepperValue, details: StepperChangeDetails) => void;
	onComplete: () => void;
	readonly getText: ((details: StepperTextDetails) => string | null | undefined) | undefined;
};

type StepOptions = {
	readonly value: StepperValue;
	readonly disabled: boolean;
	readonly optional: boolean;
	readonly invalid: boolean;
	readonly validate: StepperValidate | undefined;
};

/** One step, as its item, its trigger and its panel share it. */
export class StepperStep {
	readonly #root: StepperContext;
	readonly #options: StepOptions;
	element: HTMLElement | null = null;
	trigger: HTMLElement | null = null;
	/** Why the last check failed. */
	error = $state.raw<string | null>(null);
	hasTitle = $state(false);
	hasDescription = $state(false);
	hasTrigger = $state(false);

	constructor(root: StepperContext, options: StepOptions) {
		this.#root = root;
		this.#options = options;
	}

	/** Tells that the step has a part, until the part goes away. */
	mark(part: 'hasTitle' | 'hasDescription' | 'hasTrigger') {
		this[part] = true;
		return () => (this[part] = false);
	}

	get value() {
		return this.#options.value;
	}
	get optional() {
		return this.#options.optional;
	}
	get validate() {
		return this.#options.validate;
	}
	get id() {
		return this.#root.idOf(this.value);
	}
	get index() {
		return this.#root.steps.indexOf(this);
	}
	get isDisabled() {
		return this.#options.disabled;
	}
	get isCurrent() {
		return this.#root.current === this.value;
	}
	get isPending() {
		return this.#root.pending === this;
	}
	get isInvalid() {
		return this.#options.invalid || this.error !== null;
	}
	get isPast() {
		return this.index < this.#root.currentIndex;
	}
	/** In a linear stepper, the user came through each step before the current one. */
	get isCompleted() {
		const { completed, linear } = this.#root.options;
		return completed.includes(this.value) || (linear && this.isPast && !this.optional);
	}
	/**
	 * All of the steps are complete, and the user looks at this one. In a linear stepper, that is only
	 * at the end.
	 */
	get isFinished() {
		const { isComplete, nextStep, options } = this.#root;
		return this.isCurrent && this.isCompleted && isComplete && !(options.linear && nextStep);
	}
	get state(): StepperStepState {
		if (this.isCurrent && !this.isFinished) return 'current';
		return this.isCompleted ? 'completed' : 'upcoming';
	}
	/** What the colors and the icon tell, for a screen reader. */
	get status(): string {
		const key = this.isInvalid
			? 'invalid'
			: this.isCompleted
				? 'completed'
				: this.optional
					? 'optional'
					: null;
		return key ? this.#root.text(key, this) : '';
	}
	/** Whether its trigger can go to the step. */
	get isReachable(): boolean {
		if (this.isDisabled || this.#root.options.disabled) return false;
		if (!this.#root.options.linear) return true;
		for (const step of this.#root.steps) {
			if (step === this) return true;
			const isOpen = step.isCurrent || step.isCompleted || step.optional || step.isDisabled;
			if (!isOpen && !this.#root.wasCompleted(step)) return false;
		}
		return true;
	}
}

type ExitPlace = { panel: HTMLElement; left: number; top: number; width: string };

/** Whether `element` can no longer have the focus: it is not in the page, hidden or inert. */
function isGone(element: HTMLElement): boolean {
	return !element.getClientRects().length || element.closest('[inert]') !== null;
}

/** How much of the start of a step must be in view. */
const START_SIZE = 48;

/**
 * Whether the start of `element` is in view, with the room that `scroll-margin-top` and
 * `scroll-padding-top` keep for a header. `scrollIntoView` with `nearest` cannot tell: it does
 * nothing for a tall element that is partly in view.
 */
function isStartInView(element: HTMLElement): boolean {
	const view = element.ownerDocument.defaultView!;
	const { documentElement, body } = element.ownerDocument;
	const pixels = (value: string) => parseFloat(value) || 0;
	const viewport = view.visualViewport;
	const offset = viewport?.offsetTop ?? 0;
	let top = offset + pixels(view.getComputedStyle(documentElement).scrollPaddingTop);
	let bottom = offset + (viewport?.height ?? view.innerHeight);
	for (let box = element.parentElement; box; box = box.parentElement) {
		if (box === body || box === documentElement) break;
		const style = view.getComputedStyle(box);
		if (style.overflowY === 'visible') continue;
		const rect = box.getBoundingClientRect();
		top = Math.max(top, rect.top + pixels(style.scrollPaddingTop));
		bottom = Math.min(bottom, rect.bottom);
	}
	const rect = element.getBoundingClientRect();
	const start = rect.top - pixels(view.getComputedStyle(element).scrollMarginTop);
	// One pixel for the rounding of a scroll.
	return start >= top - 1 && rect.top + Math.min(rect.height, START_SIZE) <= bottom + 1;
}

export class StepperContext {
	readonly options: RootOptions;
	root: HTMLElement | null = null;
	/** The step whose check waits for an answer. */
	pending = $state.raw<StepperStep | null>(null);
	/** Where the last change went. */
	direction = $state<'next' | 'previous' | null>(null);
	#lastValue: StepperValue | null = null;
	#lastCompleted: StepperValue[] | undefined;
	/**
	 * The steps that were complete until the user went back in a linear stepper. They are to do again,
	 * but their triggers still take the user to the place that they reached before.
	 */
	#passed = $state.raw<StepperValue[]>([]);
	/** The place in the page of the panel that goes out, from before the change. */
	#exitPlace: ExitPlace | null = null;
	readonly #steps: StepperStep[] = [];
	/** On the server: the place of the next step that registers in the second render. */
	#cursor: number | null = null;
	/** Changes when a step comes, goes or moves after the first render. */
	#version = $state(0);
	/**
	 * Also changes in the first render. Only what depends on all of the steps reads it: a step needs
	 * the ones before it, which are here already, and must not render again for each one after it.
	 */
	#count = $state(0);
	/* eslint-disable svelte/prefer-svelte-reactivity -- nothing on the page reads them. */
	readonly #ids = new Map<StepperValue, number>();
	readonly #panels = new Map<StepperValue, HTMLElement>();
	/* eslint-enable svelte/prefer-svelte-reactivity */
	readonly #start: StepperValue | undefined;
	#isMounted = false;
	/** A step came after the first render, and is still at the end of the list. */
	#isUnsorted = false;
	#isSubmitting = false;
	#controller: AbortController | null = null;
	/**
	 * The element in a step that has the focus, or that had it when it went away. `place` is the
	 * panel or the item that held it.
	 */
	#focused: { element: HTMLElement; value: StepperValue; place: HTMLElement } | null = null;
	/** The step in which the last series of quick clicks on `Stepper.Next` started. */
	#clickedStep: StepperStep | undefined;

	constructor(options: RootOptions) {
		this.options = options;
		this.#start = options.value;
	}

	/** The steps in the order of the page. */
	get steps(): readonly StepperStep[] {
		void this.#version;
		return this.#steps;
	}
	get #allSteps(): readonly StepperStep[] {
		void this.#count;
		return this.steps;
	}
	get count(): number {
		return this.#allSteps.length;
	}
	get current(): StepperValue | null {
		return this.options.value ?? this.#allSteps.find((step) => !step.isDisabled)?.value ?? null;
	}
	get currentStep(): StepperStep | undefined {
		return this.#allSteps.find((step) => step.isCurrent);
	}
	/**
	 * The steps register in the order of the page. Thus, in the first render, a current step that is
	 * not here yet comes after each one that is.
	 */
	get currentIndex(): number {
		const index = this.steps.findIndex((step) => step.isCurrent);
		const isPartial = !this.#isMounted && this.#cursor === null;
		return index < 0 && isPartial ? this.#steps.length : index;
	}
	get nextStep(): StepperStep | undefined {
		return this.#allSteps.find((step) => step.index > this.currentIndex && !step.isDisabled);
	}
	get previousStep(): StepperStep | undefined {
		return [...this.#allSteps].reverse().find((step) => step.isPast && !step.isDisabled);
	}
	get isComplete(): boolean {
		return this.count > 0 && this.#missing() === undefined;
	}
	get progress(): number {
		if (this.isComplete) return 100;
		const steps = this.#allSteps.filter((step) => !step.isDisabled);
		const done = steps.filter((step) => step.isCompleted || (step.optional && step.isPast));
		return steps.length ? (done.length / steps.length) * 100 : 0;
	}

	#missing(): StepperStep | undefined {
		return this.#allSteps.find((step) => !step.isCompleted && !step.optional && !step.isDisabled);
	}

	/** An id that does not have the characters of the value. */
	idOf(value: StepperValue): string {
		let id = this.#ids.get(value);
		if (id === undefined) this.#ids.set(value, (id = this.#ids.size));
		return `${this.options.id}-${id}`;
	}

	stepOf(value: StepperValue): StepperStep | undefined {
		return this.#allSteps.find((step) => step.value === value);
	}

	/** The server rendered all of the steps, and renders them again. */
	settle() {
		if (this.#cursor !== null) this.#steps.length = this.#cursor;
		this.#cursor = 0;
	}

	#direct(last: StepperValue | null, value: StepperValue | null) {
		if (last === null || value === null || last === value) return;
		const indexOf = (key: StepperValue) => this.stepOf(key)?.index ?? -1;
		this.direction = indexOf(value) < indexOf(last) ? 'previous' : 'next';
	}

	/**
	 * Runs before the page changes. The new panel moves the one that goes out, thus its place is read
	 * here. And the new panel needs the direction in its start state: a different one after it would
	 * be the start of the transition.
	 */
	prepare(value: StepperValue | null) {
		this.#direct(this.#lastValue, value);
		const panel = this.#lastValue === null ? undefined : this.#panels.get(this.#lastValue);
		this.#exitPlace = panel
			? {
					panel,
					left: panel.offsetLeft,
					top: panel.offsetTop,
					width: getComputedStyle(panel).width
				}
			: null;
	}

	/**
	 * Takes a panel that goes out from the layout, and keeps it at its place: the page has only the
	 * size of the new panel. It returns the function that puts the panel back. Not in a vertical list,
	 * where each panel is in its own item: there, an exit can animate the height.
	 */
	leaveLayout(panel: HTMLElement): (() => void) | undefined {
		const place = this.#exitPlace;
		if (place?.panel !== panel || this.#steps.some(({ element }) => element?.contains(panel)))
			return;
		if (/absolute|fixed/.test(getComputedStyle(panel).position)) return;
		const { style } = panel;
		const before = EXIT_STYLES.map((name) => style[name]);
		style.position = 'absolute';
		style.width = place.width;
		// The margins move it, not `left` and `top`: they do not depend on the element that the
		// position starts from.
		const { marginLeft, marginTop } = getComputedStyle(panel);
		style.marginLeft = `${parseFloat(marginLeft) + place.left - panel.offsetLeft}px`;
		style.marginTop = `${parseFloat(marginTop) + place.top - panel.offsetTop}px`;
		return () => EXIT_STYLES.forEach((name, index) => (style[name] = before[index]));
	}

	/**
	 * Scrolls a list that scrolls sideways, such as one with many steps on a phone, until the current
	 * step is in it. Only the list moves: `scrollIntoView` would also move the page.
	 */
	#showInList() {
		const item = this.currentStep?.element;
		const list = item?.parentElement;
		if (!list || list.scrollWidth <= list.clientWidth) return;
		const box = list.getBoundingClientRect();
		const { left, right } = item.getBoundingClientRect();
		// The start of the step wins when it is wider than the list.
		if (left < box.left) list.scrollLeft += left - box.left;
		else if (right > box.right) list.scrollLeft += Math.min(right - box.right, left - box.left);
	}

	/** Follows the current step, for the direction of the change. */
	track(value: StepperValue | null) {
		const last = this.#lastValue;
		const { completed } = this.options;
		const isSameCompleted = completed === this.#lastCompleted;
		this.#lastValue = value;
		this.#lastCompleted = completed;
		if (last === null || value === null || last === value) return;
		this.#forgetHidden();
		// A step that came with the move is not at its place yet, and the move needs the order.
		if (this.#isUnsorted) this.sort();
		// Again: a step that came with the move was not in the list before.
		this.#direct(last, value);
		this.#showInList();
		// The application moved the user. When it also gave the completed steps, they stay as they are.
		const { currentStep } = this;
		if (isSameCompleted && currentStep && this.direction === 'previous') {
			this.#updateCompleted(currentStep);
		}
	}

	wasCompleted(step: StepperStep) {
		return this.#passed.includes(step.value);
	}

	text(key: StepperTextKey, step: StepperStep): string {
		const { value, index } = step;
		const { count } = this;
		const text = this.options.getText?.({ key, value, index, count });
		if (text !== undefined) return text ?? '';
		return localize(this.options.locale, TEXTS[key], { index: index + 1, count });
	}

	register(step: StepperStep, value: StepperValue) {
		if (this.#cursor !== null) {
			const before = this.#steps[this.#cursor];
			step.hasTitle = before?.hasTitle;
			step.hasDescription = before?.hasDescription;
			step.hasTrigger = before?.hasTrigger;
			this.#steps[this.#cursor++] = step;
			return () => {};
		}
		this.#steps.push(step);
		this.#count++;
		if (this.#isMounted) {
			this.#version++;
			// At the end of the list until now. It goes to its place in the page before a paint, in
			// one sort for all of the steps that came.
			if (!this.#isUnsorted) queueMicrotask(() => this.#isUnsorted && this.sort());
			this.#isUnsorted = true;
		}
		// The default is the first step that is not disabled.
		else if (this.options.value === undefined && !step.isDisabled) this.options.setValue(value);
		return () => {
			const index = this.#steps.indexOf(step);
			this.#steps.splice(index, 1);
			this.#version++;
			if (step === this.pending) this.#abort();
			// Later: while an effect ends, Svelte gives the values from before the change.
			queueMicrotask(() => {
				// With the whole stepper gone, there is nothing to repair, and a read of its props
				// makes Svelte warn.
				if (!this.#isMounted) return;
				// A step can have a new value in its place: `index` needs the order of the page.
				this.sort();
				if (this.options.value === value) this.#replaceRemoved(index);
				const focused = this.#focused;
				// Svelte takes out the top node of a block: an element that left with its step is still
				// in its place, and one that left alone before is not.
				if (focused?.value === value && focused.place.contains(focused.element)) {
					void this.#keepFocus(focused.element);
				}
			});
		};
	}

	/** The current step went away: the one that takes its place is the new one. */
	#replaceRemoved(index: number) {
		if (!this.#isMounted || this.currentStep) return;
		const isOpen = (step: StepperStep) => !step.isDisabled;
		const target =
			this.#steps.slice(index).find(isOpen) ?? this.#steps.slice(0, index).reverse().find(isOpen);
		if (target) this.#set(target, 'removed');
	}

	/** Puts the steps in the order of the page, after one came or moved. */
	sort() {
		this.#isUnsorted = false;
		const before = [...this.#steps];
		this.#steps.sort((a, b) =>
			a.element && b.element
				? a.element.compareDocumentPosition(b.element) & Node.DOCUMENT_POSITION_FOLLOWING
					? -1
					: 1
				: 0
		);
		if (this.#steps.some((step, index) => step !== before[index])) this.#version++;
	}

	registerPanel(value: StepperValue, panel: HTMLElement) {
		this.#panels.set(value, panel);
		return () => {
			if (this.#panels.get(value) === panel) this.#panels.delete(value);
		};
	}

	/** What the stepper needs from the page and from the form around it. */
	mount(root: HTMLElement) {
		this.root = root;
		this.#isMounted = true;
		if (!this.currentStep) this.#version++;
		this.#showInList();
		const form = root.closest('form');
		form?.addEventListener('submit', this.#handleSubmit, true);
		// The fields in the panels are not the ones of the stepper: the browser resets them.
		onFormReset(root, this.reset, false);
		root.addEventListener('focusin', this.#handleFocusin);
		root.addEventListener('focusout', this.#handleFocusout);
		return () => {
			this.#isMounted = false;
			this.#abort();
			root.removeEventListener('focusin', this.#handleFocusin);
			root.removeEventListener('focusout', this.#handleFocusout);
			form?.removeEventListener('submit', this.#handleSubmit, true);
		};
	}

	// The step is found now: after a removal, nothing says where the element was.
	#handleFocusin = (event: FocusEvent) => {
		const element = event.target as HTMLElement;
		const places = [
			...this.#panels,
			...this.#steps.map((step) => [step.value, step.element] as const)
		];
		const [value, place] = places.find(([, place]) => place?.contains(element)) ?? [];
		this.#focused = place ? { element, value: value!, place } : null;
	};

	#handleFocusout = (event: FocusEvent) => {
		const target = event.target as HTMLElement;
		const next = event.relatedTarget as Node | null;
		if (next) {
			if (!this.root?.contains(next)) this.#focused = null;
			return;
		}
		// The focus went to the page. It stays noted only when that is because the element went away.
		queueMicrotask(() => {
			const left = target.ownerDocument.activeElement !== target && !isGone(target);
			if (left && this.#focused?.element === target) this.#focused = null;
		});
	};

	/**
	 * A new value can hide the element with the focus while its step stays: a later removal of the
	 * step must not take the focus. One frame lets the application remove the step in a second
	 * change. A step that leaves with a transition is inert, and keeps the note until its end.
	 */
	#forgetHidden() {
		const note = this.#focused;
		if (!note) return;
		requestAnimationFrame(() => {
			if (this.#focused !== note || !isGone(note.element)) return;
			if (!this.stepOf(note.value)?.element?.closest('[inert]')) this.#focused = null;
		});
	}

	next = () => Promise.resolve(this.#next());

	/**
	 * A click on `Stepper.Next`. The second click of a double click comes in a step that the user did
	 * not see yet. It goes on only when that step has nothing to check, and never completes the last one.
	 */
	press(event: MouseEvent) {
		const { currentStep: step } = this;
		if (event.detail < 2) this.#clickedStep = step;
		else if (
			step &&
			step !== this.#clickedStep &&
			(!this.nextStep || step.validate || this.#invalidField(step))
		) {
			// The press took the focus from the step.
			void this.#show(step);
			return;
		}
		void this.next();
	}

	previous = () => {
		const target = this.previousStep;
		return Promise.resolve(target ? this.#move(target, 'previous') : false);
	};

	skip = () => {
		const { currentStep: step, nextStep: target } = this;
		if (!step?.optional || this.options.disabled) return Promise.resolve(false);
		this.#abort();
		step.error = null;
		return Promise.resolve(
			target ? this.#go(target, 'next') : this.#complete(step) && this.#submit()
		);
	};

	goTo = (value: StepperValue, reason: StepperChangeReason = 'api') => {
		const target = this.stepOf(value);
		if (!target || target.isCurrent || !target.isReachable) return Promise.resolve(false);
		return Promise.resolve(this.#move(target, reason));
	};

	reset = () => {
		const active = this.root?.ownerDocument.activeElement as HTMLElement | null | undefined;
		const from = active && this.root?.contains(active) ? active : null;
		this.#abort();
		for (const step of this.#steps) step.error = null;
		this.options.setCompleted([]);
		this.#passed = [];
		const start =
			(this.#start !== undefined && this.stepOf(this.#start)) ||
			this.#steps.find((step) => !step.isDisabled);
		if (start && !start.isCurrent) this.#set(start, 'reset');
		if (from) void this.#keepFocus(from);
	};

	/**
	 * Puts the focus in the current step when the element that had it goes away: a button for a
	 * reset at the end of the steps, or a step that the application removes.
	 */
	async #keepFocus(from: HTMLElement) {
		await tick();
		if (!this.#isMounted || !isGone(from)) return;
		if (this.#focused?.element === from) this.#focused = null;
		const { activeElement, body } = from.ownerDocument;
		// The application already put the focus in a different place.
		if (activeElement !== from && activeElement !== body) return;
		const step = this.currentStep;
		if (!step) return;
		// From a trigger to a trigger. It is also the target when no panel takes the focus.
		const toTrigger =
			from.hasAttribute('data-stepper-trigger') || this.options.focusTarget === 'none';
		if (toTrigger && step.trigger) focusWithModality(step.trigger, getInteractionModality());
		else void this.#show(step);
	}

	#next(): boolean | Promise<boolean> {
		if (this.options.disabled || this.pending) return false;
		const { currentStep: step, nextStep: target } = this;
		if (!step) return false;
		if (target) return this.#move(target, 'next');
		return this.#after(this.#check(step), () => this.#complete(step) && this.#submit());
	}

	/** A forward move checks the current step. With free navigation, only `next` does. */
	#move(target: StepperStep, reason: StepperChangeReason): boolean | Promise<boolean> {
		const step = this.currentStep;
		const forward = target.index > this.currentIndex;
		if (this.options.disabled) return false;
		if (this.pending) {
			if (forward) return false;
			this.#abort();
		}
		if (!step || !forward || (reason !== 'next' && !this.options.linear)) {
			return this.#go(target, reason);
		}
		return this.#after(this.#check(step), () => this.#go(target, reason, step));
	}

	/** Runs `then` in the same turn when there is nothing to wait for. */
	#after(result: boolean | Promise<boolean>, then: () => boolean): boolean | Promise<boolean> {
		return typeof result === 'boolean' ? result && then() : result.then((ok) => ok && then());
	}

	#go(
		target: StepperStep,
		reason: StepperChangeReason,
		completed?: StepperStep,
		report = false
	): boolean {
		const { root } = this;
		const active = root?.ownerDocument.activeElement;
		if (!this.#set(target, reason, completed)) return false;

		this.#announce(this.text('step', target));
		// A trigger keeps the focus, because it stays in the page. The buttons of a panel do not.
		// A click in Safari can leave the focus on the page, or on a dialog around the stepper.
		const hasFocus = !!active && !!root && (root.contains(active) || active.contains(root));
		// In a vertical list, the panel that closes above a trigger moves its step.
		const isMoved = reason !== 'trigger' || this.options.orientation === 'vertical';
		if (report || (hasFocus && isMoved)) {
			void this.#show(target, { focus: hasFocus && reason !== 'trigger', report });
		}
		return true;
	}

	#set(target: StepperStep, reason: StepperChangeReason, completed?: StepperStep): boolean {
		let isCanceled = false;
		this.options.onChange(target.value, {
			reason,
			cancel: () => (isCanceled = true),
			get isCanceled() {
				return isCanceled;
			}
		});
		if (isCanceled) return false;
		if (reason !== 'reset') this.#updateCompleted(target, completed);
		this.options.setValue(target.value);
		return true;
	}

	/**
	 * Writes the completed steps for a move to `target`, or for the end without it. The steps before
	 * the current one are complete only by position, thus they are added. In a linear stepper, the
	 * target and the steps after it are to do again: they do not show as completed.
	 */
	#updateCompleted(target?: StepperStep, completed?: StepperStep) {
		const before = this.options.completed;
		const end = target && this.options.linear ? target.index : Infinity;
		const removed: StepperValue[] = [];
		const added: StepperValue[] = [];
		for (const step of this.#steps) {
			const { value } = step;
			const isCompleted = step === completed || step.isCompleted;
			if (step.index >= end) {
				if (isCompleted) removed.push(value);
			} else if ((isCompleted || this.wasCompleted(step)) && !before.includes(value)) {
				added.push(value);
			}
		}
		const passed = removed.filter((value) => !this.#passed.includes(value));
		if (passed.length) this.#passed = [...this.#passed, ...passed];
		const next = [...before.filter((value) => !removed.includes(value)), ...added];
		if (added.length || next.length < before.length) this.options.setCompleted(next);
		this.#lastCompleted = this.options.completed;
	}

	/**
	 * After a move: puts the focus in the new step and brings its start into view. With `report`, the
	 * focus goes to the first field that is not correct, and the browser shows its message.
	 */
	async #show(target: StepperStep, { focus = true, report = false } = {}) {
		await tick();
		const panel = this.#panels.get(target.value);
		if (!panel) return;
		// Only here: the fields of a step that the user did not open are not in the page before.
		const invalid = report ? this.#invalidField(target) : null;
		if (invalid) target.error = invalid.validationMessage;

		const { focusTarget } = this.options;
		let to: HTMLElement | null = invalid;
		if (!to && focus && focusTarget !== 'none') {
			to = (focusTarget === 'field' && getFocusableElements(panel)[0]) || panel;
		}
		if (to) focusWithModality(to, getInteractionModality(), { preventScroll: true });

		await this.#exits();
		if (!target.isCurrent) return;
		// In a vertical list, the step starts at its item, with the trigger above the panel.
		const start = target.element?.contains(panel) ? target.element : panel;
		const here = { block: 'nearest', inline: 'nearest', behavior: 'instant' } as const;
		if (!isStartInView(start)) start.scrollIntoView({ ...here, block: 'start' });
		if (to && to !== panel) to.scrollIntoView(here);
		invalid?.reportValidity();
	}

	/**
	 * Waits until the page has its new layout. A panel that goes out of a vertical list stays in it
	 * until its motion ends, and moves the steps after it.
	 */
	async #exits() {
		await new Promise(requestAnimationFrame);
		const panels = [...this.#panels.values()].filter(
			(panel) =>
				panel.hasAttribute('data-exiting') &&
				this.#steps.some(({ element }) => element?.contains(panel))
		);
		if (!panels.length) return;
		const motions = panels.flatMap((panel) => panel.getAnimations());
		await Promise.allSettled(motions.map((motion) => motion.finished));
		await new Promise(requestAnimationFrame);
	}

	#announce(message: string) {
		if (message) announcePolite(message, this.root?.ownerDocument);
	}

	/** The native checks of the fields in the panel, and then `validate`. */
	#check(step: StepperStep): boolean | Promise<boolean> {
		step.error = null;
		if (!this.#checkFields(step)) return false;

		const controller = new AbortController();
		const { signal } = controller;
		const result = step.validate?.({ signal });
		if (!(result instanceof Promise)) return this.#settle(step, result);

		this.#controller = controller;
		this.pending = step;
		return result
			.then(
				// The fields again: the user can change one while the check waits.
				(answer) =>
					!signal.aborted &&
					step.isCurrent &&
					this.#checkFields(step) &&
					this.#settle(step, answer),
				(error) => {
					// A request that `signal` stopped is not a problem.
					if (signal.aborted) return false;
					throw error;
				}
			)
			.finally(() => {
				if (this.#controller === controller) this.#abort();
			});
	}

	#checkFields(step: StepperStep): boolean {
		const field = this.#invalidField(step);
		if (!field) return true;
		step.error = field.validationMessage;
		field.reportValidity();
		// The browser does not do it when the application cancels `invalid`, to show its own message.
		field.focus();
		return false;
	}

	#invalidField(step: StepperStep): HTMLInputElement | null {
		const panel = this.#panels.get(step.value);
		if (!panel || panel.closest('form')?.noValidate) return null;
		return panel.querySelector<HTMLInputElement>(INVALID_FIELD);
	}

	#settle(step: StepperStep, result: StepperValidation): boolean {
		if (result !== false && typeof result !== 'string') return true;
		step.error = result || this.text('failed', step);
		this.#announce(step.error);
		return false;
	}

	#abort() {
		this.#controller?.abort();
		this.#controller = null;
		this.pending = null;
	}

	/**
	 * Completes the last step. When a different step is not complete or has a field that is not
	 * correct, the user goes to that step and the result is false.
	 */
	#complete(step: StepperStep): boolean {
		this.#updateCompleted(undefined, step);
		const target =
			this.#missing() ?? this.steps.find((other) => !other.isDisabled && this.#invalidField(other));
		if (target) {
			if (target.isCurrent) void this.#show(target, { report: true });
			else this.#go(target, 'next', undefined, true);
			return false;
		}
		this.#announce(this.text('all-completed', step));
		this.options.onComplete();
		return true;
	}

	#submit(submitter?: HTMLElement | null): boolean {
		this.#isSubmitting = true;
		this.root?.closest('form')?.requestSubmit(submitter);
		this.#isSubmitting = false;
		return true;
	}

	/** A submit in the middle is a `next`. The one of the last step waits for its check. */
	#handleSubmit = (event: SubmitEvent) => {
		const step = this.currentStep;
		if (this.#isSubmitting || !step || event.target !== this.root?.closest('form')) return;
		if (!this.nextStep && !this.pending) {
			const result = this.#check(step);
			if (result === true && this.#complete(step)) return;
			if (typeof result !== 'boolean') {
				void this.#after(result, () => this.#complete(step) && this.#submit(event.submitter));
			}
		} else {
			void this.next();
		}
		event.preventDefault();
		event.stopImmediatePropagation();
	};

	/** `Enter` in a field of a form is a `next`, as it is a submit in a form with one step. */
	handlePanelKeydown = (event: KeyboardEvent) => {
		const field = event.target;
		if (event.key !== 'Enter' || event.defaultPrevented) return;
		if (isComposingKey(event)) return;
		if (!(field instanceof HTMLInputElement) || field.form !== this.root?.closest('form')) return;
		if (!field.form || /^(button|submit|reset|image|file|color)$/.test(field.type)) return;
		event.preventDefault();
		// A held key: the focus can be in the field of the next step already.
		if (!event.repeat) void this.next();
	};

	handleTriggerKeydown = (event: KeyboardEvent) => {
		// Such as `Alt` and an arrow, which is the history of the browser.
		if (event.altKey || event.ctrlKey || event.metaKey) return;
		const target = event.currentTarget as HTMLElement;
		const isVertical = this.options.orientation === 'vertical';
		const rtl = !isVertical && isRtl(target);
		const [previous, next] = isVertical
			? ['ArrowUp', 'ArrowDown']
			: rtl
				? ['ArrowRight', 'ArrowLeft']
				: ['ArrowLeft', 'ArrowRight'];
		const triggers = this.steps
			.filter((step) => step.trigger && step.isReachable)
			.map((step) => step.trigger!);
		const index = triggers.indexOf(target);
		let to: HTMLElement | undefined;
		if (event.key === previous) to = triggers[index - 1];
		else if (event.key === next) to = triggers[index + 1];
		else if (event.key === 'Home') to = triggers[0];
		else if (event.key === 'End') to = triggers.at(-1);
		else return;
		event.preventDefault();
		if (to) focusWithModality(to, 'keyboard');
	};
}

export function setStepperContext(context: StepperContext) {
	setContext(ROOT_KEY, context);
}

export function useStepperContext(part: string): StepperContext {
	const context = getContext<StepperContext | undefined>(ROOT_KEY);
	if (!context) throw new Error(`${part} must be used inside a Stepper.Root`);
	return context;
}

export function setStepperStep(step: StepperStep) {
	setContext(STEP_KEY, step);
}

export function useStepperStep(part: string): StepperStep {
	const step = getContext<StepperStep | undefined>(STEP_KEY);
	if (!step) throw new Error(`${part} must be used inside a Stepper.Item`);
	return step;
}
