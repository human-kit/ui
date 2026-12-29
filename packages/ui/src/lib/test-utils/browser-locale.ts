/**
 * The locale of the browser for a formatter without a `locale`, in the code of this page. A test
 * cannot change the locale of its browser. Returns a function that puts the real one back.
 */
export function setBrowserLocale(locale: string) {
	const names = ['NumberFormat', 'DateTimeFormat', 'PluralRules'] as const;
	const natives = names.map((name) => Intl[name]);
	names.forEach((name, i) => {
		Intl[name] = new Proxy(natives[i], {
			construct: (native, [locales, options]) =>
				Reflect.construct(native, [locales ?? locale, options]),
			apply: (native, self, [locales, options]) =>
				Reflect.apply(native, self, [locales ?? locale, options])
		}) as never;
	});
	return () => names.forEach((name, i) => (Intl[name] = natives[i] as never));
}
