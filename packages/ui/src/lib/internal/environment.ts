type ImportMetaWithEnv = ImportMeta & {
	readonly env?: {
		readonly DEV?: boolean;
		readonly SSR?: boolean;
	};
};

/**
 * Whether the code runs in a browser.
 *
 * In a Vite client build `import.meta.env.SSR` is the literal `false`, so the whole expression
 * folds to `true` and a bundler drops every server-only branch. That is what keeps the server
 * copy of a part out of the browser bundle. Anywhere else (a server build, Vitest, another
 * bundler, plain Node) the flag is `true` or missing and a runtime check decides. A jsdom test
 * has a `window` and gets the browser path, as before.
 */
export const browser =
	(import.meta as ImportMetaWithEnv).env?.SSR === false ||
	(typeof window !== 'undefined' && typeof document !== 'undefined');
export const dev = (import.meta as ImportMetaWithEnv).env?.DEV ?? false;
/**
 * Whether the platform uses Cmd where the rest use Ctrl.
 *
 * Only for *naming* a shortcut — `aria-keyshortcuts`, a hint in the UI. Never gate behaviour
 * on it: handlers should accept `ctrlKey || metaKey` and let either work everywhere, which is
 * both simpler and right for a user on an Apple keyboard plugged into something else.
 *
 * `false` on the server, where there is no platform to read; the value is corrected on
 * hydration, and an attribute that names a key is safe to settle a tick late.
 */
export const isApplePlatform =
	browser &&
	/mac|iphone|ipad|ipod/i.test(
		(navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
			navigator.platform ??
			''
	);
