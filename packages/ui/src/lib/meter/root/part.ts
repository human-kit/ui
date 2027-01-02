import type { ProgressContext } from '../../progress/root/context.js';
import { ProgressPart } from '../../progress/root/part.js';
import type { MeterContext, MeterOrientation } from './context.js';

/** The state attributes that the client template of every part has. */
export const TEMPLATE_STATE: Readonly<Record<string, unknown>> = {
	'data-orientation': 'horizontal',
	'data-status': 'optimum'
};

/** Fills `percent` of a track from its start edge, which is the bottom of a vertical one. */
export function fillStyle(orientation: MeterOrientation, percent: number) {
	return orientation === 'vertical'
		? `position: absolute; inset-inline: 0; bottom: 0; height: ${percent}%;`
		: `position: absolute; inset-block: 0; inset-inline-start: 0; width: ${percent}%;`;
}

/**
 * A part of a meter. A meter is a progress bar with another role and another state: it takes the
 * part of `Progress`, which the root syncs in its own effect, and it changes the attributes.
 */
export class MeterPart<
	Props extends Record<string | symbol, unknown> = Record<string | symbol, unknown>
> extends ProgressPart<Props> {
	constructor(
		props: Record<string | symbol, unknown>,
		meter: MeterContext | null,
		own: ReadonlySet<string | symbol>,
		fixed: Record<string, string>,
		bind?: (element: HTMLElement | null) => void
	) {
		super(props, meter as unknown as ProgressContext | null, own, fixed, bind);
	}

	get meter() {
		return this.progress as unknown as MeterContext;
	}

	/** The style of the part, before the one of the consumer. */
	get baseStyle(): string {
		return '';
	}

	override get templateAttributes(): Readonly<Record<string, unknown>> {
		return TEMPLATE_STATE;
	}

	override get attributes(): Record<string, unknown> {
		const { class: className, style } = this.props;
		return {
			class: className,
			style: [this.baseStyle, style].filter(Boolean).join(' ') || undefined,
			'data-orientation': this.meter.orientation,
			'data-status': this.meter.status
		};
	}
}
