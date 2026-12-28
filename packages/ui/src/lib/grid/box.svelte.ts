/* eslint-disable @typescript-eslint/no-explicit-any -- rows, values and columns of each type go through this file. */
import { mount, unmount, untrack, type Component, type Snippet } from 'svelte';
import Host from './grid-content.svelte';
import type { Renderer } from './core.js';
export class Box {
	ctx = $state.raw<any>();
	constructor(
		ctx: any,
		public snippet?: Snippet<[any]>,
		public component?: Component<any>,
		public keyed?: boolean
	) {
		this.ctx = ctx;
	}
}
/**
 * Mounts a snippet or a component one time in a recycled cell. After that, only its argument changes. With
 * `keyed`, a different row makes the content again: a control has state of its own, such as a draft that is
 * not saved, and it must not go to the row that takes its place.
 */
export const toRenderer =
	(
		context: Map<any, any>,
		snippet?: Snippet<[any]>,
		component?: Component<any>,
		keyed?: boolean
	): Renderer<any> =>
	(el, ctx) => {
		const [box, app] = untrack(() => {
			const b = new Box(ctx, snippet, component, keyed);
			return [b, mount(Host, { target: el, props: { box: b }, context })] as const;
		});
		return {
			update: (c) => {
				box.ctx = c;
			},
			destroy: () => void unmount(app)
		};
	};
