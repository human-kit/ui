/**
 * One panel of a module, such as a rename or a dialog. Its component loads when it first opens, and it has
 * its own root, so it never joins a popover or a dialog of the application.
 */
import { mount, tick, unmount, type Component } from 'svelte';
import type { PluginHost } from '../core.js';

export class PanelState<O> {
	open = $state.raw<O | null>(null);
}

export type PanelProps<O, K> = { panel: PanelState<O>; kit: K; close: (which: O) => void };

export function createPanel<T, O extends object, K>(
	host: PluginHost<T>,
	load: () => Promise<{ default: Component<PanelProps<O, K>> }>,
	kit: () => K
) {
	const panel = new PanelState<O>();
	let shown: ReturnType<typeof mount> | undefined;
	let loading: Promise<void> | undefined;
	let layer: HTMLElement | undefined;
	let dead = false;
	/** Where the focus goes back to. */
	let back: PluginHost<T>['grid']['active'] | undefined;
	let from: Element | null = null;

	const attach = async () => {
		const component = (await load()).default;
		if (dead || shown) return;
		layer = host.root.ownerDocument.createElement('div');
		layer.setAttribute('data-grid-panels', '');
		host.root.parentElement!.append(layer);
		shown = mount(component, {
			target: layer,
			props: { panel, kit: kit(), close },
			context: host.options().context
		});
	};
	async function show(next: O) {
		const doc = host.root.ownerDocument;
		// The element to give the focus back to, and the cell of the grid when it is one.
		from = doc.activeElement;
		back = host.root.contains(from) ? { ...host.grid.active } : undefined;
		await (loading ??= attach());
		if (!dead) panel.open = next;
	}
	function close(which: O) {
		if (panel.open !== which) return;
		panel.open = null;
		void tick().then(() =>
			requestAnimationFrame(() => {
				const doc = host.root.ownerDocument,
					active = doc.activeElement;
				if (dead || panel.open) return;
				if (active && active !== doc.body && !layer?.contains(active)) return;
				if (back?.column !== undefined)
					host.grid.focus(back.header ? -1 : back.row, back.column as never);
				else if (from?.isConnected) (from as HTMLElement).focus({ preventScroll: true });
			})
		);
	}
	return {
		state: panel,
		show,
		close: () => panel.open && close(panel.open),
		destroy() {
			dead = true;
			if (shown) void unmount(shown);
			layer?.remove();
		}
	};
}
