// The commands of `vitest.commands.ts`, as `commands` from `vitest/browser` reads them.
declare module 'vitest/browser' {
	interface BrowserCommands {
		/** The HTML that the server sends for a demo, by the paths from the root of the docs. */
		renderDemoOnServer: (page: string, demo: string) => Promise<{ head: string; body: string }>;
	}
}

export {};
