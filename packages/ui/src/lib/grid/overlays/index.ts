/**
 * The states of a load: skeleton rows while the rows come, an error with a new try, and a bar over rows that
 * load again. A grid without this module does not load this file.
 */
import { mount, unmount } from 'svelte';
import type { PluginHooks, PluginHost } from '../core.js';
import Overlay from './overlay.svelte';
import { adoptBar } from './bar.js';
import { en, es, type OverlayMessages } from './messages.js';

export type { OverlayMessages };
export { en as overlayEn, es as overlayEs };

type Options = {
	loading?: boolean;
	/** `true` for the text of the grid, or your own text. */
	loadError?: boolean | string;
	onRetry?: () => void;
	context?: Map<unknown, unknown>;
};

const ROW = 32,
	/** The least number of skeleton rows of a grid with the height of its rows. */
	LEAST = 5;

export function overlays<T>(host: PluginHost<T>): PluginHooks<T, object> {
	const o = () => host.options() as unknown as Options;
	const words = () => (host.options().locale?.toLowerCase().startsWith('es') ? es : en);
	let shown: object | undefined;
	let banner: { element: HTMLElement; view: object } | undefined;
	let started = false;
	let dead = false;

	const rowHeight = () => {
		const height = host.options().rowHeight;
		return typeof height === 'number' ? height : ROW;
	};
	const clear = () => {
		if (shown) void unmount(shown);
		shown = undefined;
	};
	const clearBanner = () => {
		if (!banner) return;
		void unmount(banner.view);
		banner.element.remove();
		banner = undefined;
		host.root.style.maxHeight = '';
	};
	const view = (target: HTMLElement, height: number) => {
		const { loading, loadError, onRetry, context } = o();
		return mount(Overlay, {
			target,
			context,
			props: {
				loading: !!loading,
				error: typeof loadError === 'string' ? loadError : '',
				retry: onRetry,
				words: words(),
				rowHeight: rowHeight(),
				height,
				columns: host.geometry?.columns ?? []
			}
		});
	};

	/** The bar of a load, and the error of a grid that has rows. */
	function state() {
		if (dead) return;
		const root = host.root,
			{ loading, loadError } = o();
		root.toggleAttribute('data-loading', !!loading);
		if (loading) root.setAttribute('aria-busy', 'true');
		else root.removeAttribute('aria-busy');
		clearBanner();
		if (!loading) root.style.minHeight = '';
		if (!loadError || loading || !host.grid.count) return;
		const element = root.ownerDocument.createElement('div');
		element.setAttribute('data-grid-banner', '');
		root.after(element);
		banner = { element, view: view(element, 0) };
		// Below the rows, never over them: the grid gives it this much of its height.
		element.style.cssText =
			'box-sizing:border-box;margin-top:8px;border-radius:var(--hkg-radius,8px);background:Canvas;color:CanvasText;' +
			'border:1px solid color-mix(in srgb,CanvasText 25%,transparent)';
		queueMicrotask(() => {
			if (banner?.element === element)
				root.style.maxHeight = `calc(100% - ${element.offsetHeight + 8}px)`;
		});
	}

	return {
		api: {},
		noRows(cell) {
			clear();
			const { loading, loadError } = o();
			if (!loading && !loadError) return false;
			// The core says that the cell of no rows is disabled. The one of an error has a button.
			queueMicrotask(() => cell.removeAttribute('aria-disabled'));
			cell.style.padding = '0';
			// The skeleton has the columns, so it scrolls with them.
			if (loading) {
				cell.removeAttribute('data-pinned');
				cell.style.width = '100%';
			}
			cell.style.overflow = 'visible';
			// The grid puts the cell in its row after this call.
			queueMicrotask(() => {
				const row = cell.parentElement;
				if (dead || !row || !cell.isConnected) return;
				const root = host.root;
				const head = root.querySelector<HTMLElement>('[data-grid-header]')?.offsetHeight ?? 0;
				let height = root.clientHeight - head;
				if (loading && height < rowHeight() * LEAST) {
					height = rowHeight() * LEAST;
					root.style.minHeight = `${head + height + 2}px`;
				}
				const size = loading ? height : Math.max(64, height);
				row.style.height = cell.style.height = `${size}px`;
				shown = view(cell, height);
			});
			return true;
		},
		update(changed) {
			if (!('loading' in changed || 'loadError' in changed)) return;
			queueMicrotask(() => {
				if (dead) return;
				// The empty row is made again, with the new state.
				if (!host.grid.count) host.relay();
				state();
			});
			return undefined;
		},
		chrome() {
			if (started) return;
			started = true;
			queueMicrotask(() => {
				if (dead) return;
				adoptBar(host.root);
				state();
			});
		},
		destroy() {
			dead = true;
			clear();
			clearBanner();
		}
	};
}
