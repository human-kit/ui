import {
	BUTTON_EVENT_PROPS,
	ButtonInteraction,
	FOCUSED,
	FOCUS_VISIBLE,
	HOVERED,
	PRESSED,
	forwardButtonEvent
} from '../../primitives/button-interaction.svelte.js';
import { ElementPart } from '../../primitives/element-part.js';
import { SWIPE_IGNORE_ATTRIBUTE } from '../../primitives/swipe-gesture.js';
import { SVELTE_PROPS } from './toast-part.js';

/**
 * The `<button>` of `Toast.Close` and `Toast.Action`: the hover, press and focus state of a
 * `Button.Root`, without its component. A toast mounts and leaves often, and the pending state
 * and announcements of the full button never apply.
 *
 * The template gives every event of the button to `handleEvent`, which updates the flags, calls
 * the handler of the consumer, and then `press` for a click that nothing prevented.
 */
export class ToastButtonPart extends ElementPart {
	readonly #interaction = new ButtonInteraction();
	readonly #press: () => void;

	/**
	 * @param marker The data attribute that names the part, such as `data-toast-close`.
	 * @param own The props of the part besides the ones every toast button handles.
	 */
	constructor(
		props: Record<string | symbol, unknown>,
		marker: string,
		own: readonly string[],
		press: () => void,
		bind: (element: HTMLElement | null) => void
	) {
		super(
			props,
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- never changed.
			new Set<string | symbol>([
				...SVELTE_PROPS,
				...own,
				...BUTTON_EVENT_PROPS,
				'type',
				'data-button-root',
				marker,
				SWIPE_IGNORE_ATTRIBUTE
			]),
			{
				type: 'button',
				'data-button-root': 'true',
				[marker]: 'true',
				[SWIPE_IGNORE_ATTRIBUTE]: ''
			},
			bind
		);
		this.#press = press;
	}

	override get attributes() {
		const disabled = this.props.disabled;
		const flags = this.#interaction.flags;
		return {
			class: this.props.class,
			'data-disabled': disabled || undefined,
			'data-hovered': ((flags & HOVERED) !== 0 && !disabled) || undefined,
			'data-pressed': ((flags & PRESSED) !== 0 && !disabled) || undefined,
			'data-focused': (flags & FOCUSED) !== 0 || undefined,
			'data-focus-visible': ((flags & FOCUS_VISIBLE) !== 0 && !disabled) || undefined
		};
	}

	readonly handleEvent = (event: Event) => {
		this.#interaction.update(event, !!this.props.disabled, this.handleEvent);
		// The handler of the consumer runs first, and can prevent the press.
		forwardButtonEvent(this.props as Record<string, unknown>, event);
		if (event.type === 'click' && !event.defaultPrevented) this.#press();
	};
}
