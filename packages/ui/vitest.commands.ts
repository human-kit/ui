import type { BrowserCommand, BrowserCommandContext } from 'vitest/node';

type ServerRender = { head: string; body: string };

/** The locale in which `renderOnServer` formats a number or a date without one. */
export const localeOnServer: BrowserCommand<[]> = () =>
	new Intl.DateTimeFormat().resolvedOptions().locale;

/**
 * Renders a component the way a server would, for a browser test that hydrates it.
 *
 * A browser test only has the client build of a component, and hydration needs the markup the
 * server build writes (its comments are how hydration finds its place). The project's own Vite
 * server compiles the file for SSR, and `svelte/server` is loaded through it too so both are
 * the same Svelte. The test then sets the body into the page and calls `hydrate`.
 */
export const renderOnServer: BrowserCommand<
	[file: string, props?: Record<string, unknown>]
> = async (context, file, props) => (await render(context, file, props)).body;

/** The same, with what the component writes in the head of the page. */
export const renderPageOnServer: BrowserCommand<[file: string, props?: Record<string, unknown>]> =
	render;

/**
 * Compiles a component and its imports for `renderOnServer`. The first render does it otherwise,
 * inside the time limit of the test that asks for it. Call it in `beforeAll`.
 */
export const compileForServer: BrowserCommand<[file: string]> = async (context, file) => {
	await context.project.vite.ssrLoadModule(file);
	await context.project.vite.ssrLoadModule('svelte/server');
};

async function render(
	context: BrowserCommandContext,
	file: string,
	props: Record<string, unknown> = {}
): Promise<ServerRender> {
	const vite = context.project.vite;
	const component = await vite.ssrLoadModule(file);
	const server = await vite.ssrLoadModule('svelte/server');
	const { head, body } = server.render(component.default, { props });

	return { head, body };
}
