import { browser } from '#env';

type ImportMetaWithEnv = ImportMeta & {
	readonly env?: {
		readonly DEV?: boolean;
	};
};

/**
 * Whether the code runs in a browser.
 *
 * The package `imports` map picks the module by export condition, as `esm-env` did. A browser
 * build gets the literal `true` and a server build the literal `false`, so a bundler drops the
 * variant it does not need. With no condition the module checks `window` at run time.
 */
export { browser };
export const dev = (import.meta as ImportMetaWithEnv).env?.DEV ?? false;
/**
 * Whether the platform uses Cmd where the rest use Ctrl.
 *
 * Only for *naming* a shortcut — `aria-keyshortcuts`, a hint in the UI. Never gate a shortcut
 * on it: handlers should accept `ctrlKey || metaKey` and let either work everywhere, which is
 * both simpler and right for a user on an Apple keyboard plugged into something else.
 *
 * The one exception is a key that the system itself uses for something else: Option+Tab moves the
 * focus on an Apple platform, and Alt+Tab changes the window on the rest.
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
/**
 * Whether the platform is Android, where Back is a close request for the page. An Android browser
 * that asks for the desktop version of a site hides the name of the system, and this is `false`.
 */
export const isAndroid = browser && /Android/.test(navigator.userAgent);
