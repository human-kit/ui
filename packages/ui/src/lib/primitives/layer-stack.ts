import { untrack } from 'svelte';
import { createSubscriber } from 'svelte/reactivity';
import { createCloseRequestWatcher, type CloseRequestHandler } from './close-request.js';

/**
 * Unified global stack of dismissable layers (dialogs, popovers, menus).
 *
 * Every floating surface that can be dismissed with Escape, Back or an outside press
 * registers here in open order. Only the topmost layer of the WHOLE stack may
 * respond to a dismiss interaction, regardless of kind — so pressing Escape with
 * a popover open inside a dialog closes just the popover, and the next Escape
 * closes the dialog. Kind-specific stacks (dialog/popover/menu) are thin views
 * over this shared stack; keeping them separate was the root cause of a single
 * Escape or outside press dismissing a dialog together with the popover/menu
 * opened inside it.
 *
 * It also owns the z-index math for every layer, so modal surfaces (dialogs,
 * drawers) and floating ones (popovers, menus) are laid out against a single
 * scale. The math used to live in `dialog/root/dialog-stack.ts`, which meant
 * Menu and Popover imported from Dialog just to place themselves.
 */

/**
 * `dialog` covers every MODAL surface — dialogs and drawers alike. They share the
 * kind on purpose: the level that drives their z-index counts layers per kind, so
 * a separate `drawer` kind would mint a drawer opened over a dialog the very same
 * level, and the two would collide at the same z-index.
 */
export type LayerKind = 'dialog' | 'popover' | 'menu';

/**
 * How a layer answers a close request of the platform, such as Back on Android. It gives the function
 * that closes the layer, which does nothing for a layer that does not close on `Escape`. A layer that
 * is a part of the page, such as a fixed sheet, gives nothing: the browser then keeps Back.
 */
export type CloseRequest = () => CloseRequestHandler | undefined;

type LayerEntry = {
	id: symbol;
	kind: LayerKind;
	isExiting?: () => unknown;
	closeRequest?: CloseRequest;
};

const layerStack: LayerEntry[] = [];

/**
 * Listeners notified after every push/remove. Lets an open layer re-derive
 * stack-dependent values (e.g. a dialog's z-index level) as siblings open/close,
 * instead of freezing them at push time.
 */
const stackListeners = new Set<() => void>();

function notifyStackChanged(): void {
	for (const listener of [...stackListeners]) {
		listener();
	}
}

/** Subscribe to stack changes (any push/remove). Returns an unsubscribe function. */
export function subscribeLayerStack(listener: () => void): () => void {
	stackListeners.add(listener);
	return () => {
		stackListeners.delete(listener);
	};
}

/** The topmost layer that is not in its exit animation. */
function getTopLayer(): LayerEntry | undefined {
	return layerStack.filter((entry) => !entry.isExiting?.()).at(-1);
}

/**
 * What answers Back above the layers and is not one of them: the suggestions at a caret. One field
 * has the focus, thus there is one at most. A variable, not a list, which the bundle of a component
 * without it drops.
 */
let aboveLayers: CloseRequest | undefined;

const updateWatcher = /* @__PURE__ */ createCloseRequestWatcher(() =>
	// Some callers are in an effect, which must not depend on the state of the other layers.
	untrack(() => (aboveLayers ?? getTopLayer()?.closeRequest)?.())
);

/**
 * Gives Back to a surface above the layers, which keeps its own rules for the keys and for a press
 * outside. Returns the function that takes it away.
 */
export function pushCloseRequest(closeRequest: CloseRequest): () => void {
	aboveLayers = closeRequest;
	updateWatcher(true);
	return () => {
		if (aboveLayers !== closeRequest) return;
		aboveLayers = undefined;
		updateWatcher();
	};
}

/** Call it when a layer that stays in the stack starts or stops its exit. */
export function updateCloseRequest(): void {
	updateWatcher();
}

/**
 * Register a layer when it opens. Returns its identity for later checks. A layer that stays in the
 * stack until its exit animation ends, to keep its z-index, gives `isExiting` (see `ownsKeys`).
 */
export function pushLayer(
	kind: LayerKind,
	isExiting?: () => unknown,
	closeRequest?: CloseRequest
): symbol {
	const id = Symbol(`${kind}-layer`);
	layerStack.push({ id, kind, isExiting, closeRequest });
	notifyStackChanged();
	updateWatcher(true);
	openedAt = performance.now();
	return id;
}

let openedAt = 0;

/** Whether a layer opened after this event, which can be the one that opened it. */
export function hasLayerOpenedSince(event: Event): boolean {
	return openedAt >= event.timeStamp;
}

/** Unregister a layer when it closes. */
export function removeLayer(id: symbol): void {
	const index = layerStack.findIndex((entry) => entry.id === id);
	if (index !== -1) {
		layerStack.splice(index, 1);
		notifyStackChanged();
		updateWatcher();
	}
}

/**
 * CURRENT index of a layer among the open layers of its own kind (0-based, in
 * stack order), or -1 when it isn't in the stack. Unlike a level captured at
 * push time, this stays correct when earlier siblings close and reopen.
 */
export function getLayerKindIndex(id: symbol): number {
	const entry = layerStack.find((candidate) => candidate.id === id);
	if (!entry) return -1;
	let index = 0;
	for (const candidate of layerStack) {
		if (candidate.id === id) return index;
		if (candidate.kind === entry.kind) index += 1;
	}
	return -1;
}

/** Whether this layer is the topmost of the whole stack (any kind). */
export function isTopmostLayer(id: symbol | null): boolean {
	return layerStack.at(-1)?.id === id;
}

/**
 * Whether the next key is for this layer: the topmost one that is not in its exit animation. A
 * second Escape during that animation closes the layer below. A press does not use this: a double
 * click on the overlay that fades out must not close two layers.
 */
export function ownsKeys(id: symbol | null): boolean {
	return getTopLayer()?.id === id;
}

/** Number of open layers, optionally filtered by kind. */
export function getLayerCount(kind?: LayerKind): number {
	if (kind === undefined) return layerStack.length;
	let count = 0;
	for (const entry of layerStack) {
		if (entry.kind === kind) count += 1;
	}
	return count;
}

/* ── z-index scale ──────────────────────────────────────────────────── */

/** Base z-index for the first modal layer. Each nested one climbs by the increment. */
const BASE_Z_INDEX = 9990;
const Z_INDEX_INCREMENT = 10;

/** Z-index for a modal layer's backdrop at `level` (its index among open modals). */
export function getOverlayZIndex(level: number): number {
	return BASE_Z_INDEX + level * Z_INDEX_INCREMENT;
}

/** Z-index for a modal layer's panel — one above its own backdrop. */
export function getContentZIndex(level: number): number {
	return BASE_Z_INDEX + level * Z_INDEX_INCREMENT + 1;
}

/**
 * Z-index a floating layer (popover/menu/calendar) should use so it renders ABOVE
 * the topmost open modal — or above page content when none is open. Without this,
 * a popover opened inside a (nested) dialog kept its fixed z-index and rendered
 * behind the dialog, because each nested modal's panel sits at a higher z-index
 * than the popover's old constant. Resolves to 9999 with no modals open (the prior
 * fixed value), and climbs past the stack as modals nest.
 */
export function getFloatingLayerZIndex(): number {
	return BASE_Z_INDEX + getLayerCount('dialog') * Z_INDEX_INCREMENT + 9;
}

const trackLayerStack = /* @__PURE__ */ createSubscriber(subscribeLayerStack);

/**
 * `getFloatingLayerZIndex` for a layer that outlives the ones around it, such as a toast: a
 * derived that reads it follows each modal that opens or closes later.
 */
export function followFloatingLayerZIndex(): number {
	trackLayerStack();
	return getFloatingLayerZIndex();
}

/**
 * Z-index for a floating layer's backdrop — one below its content (mirrors the
 * modal overlay/content pairing).
 */
export function getFloatingLayerOverlayZIndex(): number {
	return getFloatingLayerZIndex() - 1;
}

/* ── inline style ───────────────────────────────────────────────────── */

/**
 * The inline style of a panel at an anchor. The coordinates are right only with `position: fixed`,
 * thus the style of the application comes before it and can change all the rest.
 */
export function layerStyle(zIndex: number, style: string | null | undefined): string {
	return `z-index: ${zIndex}; ${style ? `${style}; ` : ''}position: fixed;`;
}

/**
 * The inline style of a layer that covers the page. The style of the application comes last: it can
 * put the layer in a box, with `position: absolute`.
 */
export function overlayStyle(zIndex: number, style: string | null | undefined): string {
	return `position: fixed; inset: 0; z-index: ${zIndex}; ${style ?? ''}`;
}
