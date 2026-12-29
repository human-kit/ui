import { flushSync, hydrate, unmount } from 'svelte';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import { setBrowserLocale } from '../../test-utils/browser-locale.js';
import ServerLocaleTest from './server-locale-test.svelte';

// The server writes the chart in the locale of its machine, and the browser has that of its user:
// German here.
const FIXTURE = 'src/lib/chart/root/server-locale-test.svelte';
type Props = { locale?: string; provided?: string };
const CASES: Record<string, Props> = {
	none: {},
	provider: { provided: 'en-US' },
	both: { provided: 'en-US', locale: 'es-ES' }
};

const served = new Map<string, string>();
let restore: () => void;
let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

beforeAll(async () => {
	restore = setBrowserLocale('de-DE');
	for (const [name, props] of Object.entries(CASES))
		served.set(name, await commands.renderOnServer(FIXTURE, props));
}, 90_000);
afterAll(() => restore());

afterEach(() => {
	if (app) void unmount(app);
	target?.remove();
	app = null;
	target = null;
	vi.restoreAllMocks();
});

/** Hydrates the chart of a case, and gives its texts before and after, and what Svelte warned. */
function load(name: string) {
	const warned = [vi.spyOn(console, 'warn'), vi.spyOn(console, 'error')];
	target = document.createElement('div');
	target.style.cssText = 'width: 400px';
	target.innerHTML = served.get(name)!;
	document.body.append(target);
	const host = target;
	const texts = () => [
		...[...host.querySelectorAll('svg[data-plot] text')].map((el) => el.textContent!.trim()),
		...[...host.querySelectorAll('[data-point]')].map((el) => el.getAttribute('aria-label')!)
	];
	const before = texts().join(' | ');
	const props = $state({ ...CASES[name] });
	app = hydrate(ServerLocaleTest, { target: host, props });
	flushSync();
	return { before, after: () => texts().join(' | '), props, warned };
}

describe('the locale of a chart from a server', () => {
	it('is that of the browser after hydration, without a `locale`', () => {
		const { before, after, warned } = load('none');
		expect(before).not.toContain('Mai');
		expect(after()).toContain('Mai');
		expect(after()).toContain('1.000');
		for (const spy of warned) expect(spy).not.toHaveBeenCalled();
	});

	it('is that of `LocaleProvider`, on the server and in the browser', () => {
		const { before, after, props, warned } = load('provider');
		expect(before).toContain('May');
		expect(before).toContain('1,000');
		expect(after()).toContain('May');
		expect(after()).toContain('1,000');
		expect(after()).not.toContain('Mai');
		for (const spy of warned) expect(spy).not.toHaveBeenCalled();

		props.provided = 'fr-FR';
		flushSync();
		expect(after()).toContain('mai');
	});

	it('is its own `locale` before that of `LocaleProvider`', () => {
		const { before, after } = load('both');
		expect(before).toContain('mayo');
		expect(after()).toContain('mayo');
	});
});
