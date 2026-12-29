// The commands `vitest.commands.ts` adds to browser tests, as `commands` from `vitest/browser`
// reads them.
declare module 'vitest/browser' {
	interface BrowserCommands {
		/** Compiles a component for `renderOnServer`, so that the first render is fast. */
		compileForServer: (file: string) => Promise<void>;
		/** The locale in which `renderOnServer` formats a number or a date without one. */
		localeOnServer: () => Promise<string>;
		/** The server's markup of a component, by its path from the project root. */
		renderOnServer: (file: string, props?: Record<string, unknown>) => Promise<string>;
		/** The same, with what the component writes in the head of the page. */
		renderPageOnServer: (
			file: string,
			props?: Record<string, unknown>
		) => Promise<{ head: string; body: string }>;
	}
}

export {};
