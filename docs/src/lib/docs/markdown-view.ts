/**
 * Renders a docs page as plain Markdown — what `/docs/<slug>.md` serves and what
 * the "View as Markdown" link opens.
 *
 * The source files are Svelte-flavoured markdown: a `<script>` block of imports
 * plus component tags (`<Demo>`, `<ApiReference>`, `<InstallCommand>`) that stand
 * in for content the site generates at render time. Serving that text verbatim
 * hands the reader — or an LLM following the link — markup like
 * `<ApiReference api={api} />` where the API reference should be, which is worse
 * than useless: it looks like content but says nothing.
 *
 * So each tag is expanded here into the markdown equivalent of what the page
 * renders: a demo becomes its source in a fenced block, an API reference becomes
 * the same tables in pipe syntax. Everything the tags stood for is bundled at
 * build time (`?raw` / JSON globs), so this works on the serverless adapter with
 * no filesystem access.
 */
import type { ApiPart, ApiProp, ComponentApi } from './api-types.js';
import { parsePageSource } from './markdown/page-source.js';

const pages = import.meta.glob('/src/content/**/index.md', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

const demos = import.meta.glob('/src/content/**/demos/*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

const apis = import.meta.glob('/src/content/**/api.json', { eager: true }) as Record<
	string,
	{ default: ComponentApi }
>;

/** Slugs that have a markdown source behind them (used for the prerender list). */
export function markdownSlugs(): string[] {
	return Object.keys(pages).map((path) => path.slice('/src/content/'.length, -'/index.md'.length));
}

/** The frontmatter title and description of a page, or null for a slug with no markdown. */
export function pageMeta(slug: string): { title: string; description: string | null } | null {
	const source = pages[`/src/content/${slug}/index.md`];
	if (source === undefined) return null;
	const { title, description } = parsePageSource(source);
	return { title, description };
}

/** `./demos/hero.svelte?highlight` from page `button` -> `/src/content/button/demos/hero.svelte`. */
function resolveImport(slug: string, specifier: string): string {
	const clean = specifier.split('?')[0];
	// A page can show the demo of another page, with `../grid-data/demos/tree.svelte`.
	return new URL(clean, `file:///src/content/${slug}/`).pathname;
}

/**
 * Maps each local name in the page's `<script>` block to the file it imports, so
 * `source={heroSource}` and `api={api}` can be traced back to real content. Only
 * default imports of local paths matter here; anything else (the component
 * barrel) is deliberately ignored.
 */
function importMap(source: string, slug: string): Record<string, string> {
	const script = source.match(/<script[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? '';
	const map: Record<string, string> = {};
	for (const [, name, specifier] of script.matchAll(
		/import\s+([A-Za-z_$][\w$]*)\s+from\s+'(\.[^']+)'/g
	)) {
		map[name] = resolveImport(slug, specifier);
	}
	return map;
}

/** Pipe syntax has no escape for a newline, and `|` would open a new cell. */
function cell(text: string): string {
	return text
		.replace(/\s*\n\s*/g, ' ')
		.replace(/\|/g, '\\|')
		.trim();
}

function propsTable(props: ApiProp[]): string {
	const rows = props.map((prop) => {
		const name = `\`${prop.name}\`${prop.required ? ' \\*' : ''}`;
		const def = prop.default ? `\`${cell(prop.default)}\`` : '—';
		return `| ${name} | \`${cell(prop.type)}\` | ${def} | ${cell(prop.description)} |`;
	});
	return ['| Prop | Type | Default | Description |', '| --- | --- | --- | --- |', ...rows].join(
		'\n'
	);
}

function partSection(part: ApiPart): string {
	const blocks = [`### ${part.name}`];
	if (part.description) blocks.push(cell(part.description));

	if (part.props.length > 0) {
		blocks.push(propsTable(part.props));
		blocks.push(
			'\\* required. Native HTML attributes of the underlying element are also accepted.'
		);
	}

	if (part.dataAttributes.length > 0) {
		blocks.push(
			[
				'| Data attribute | Description |',
				'| --- | --- |',
				...part.dataAttributes.map((a) => `| \`${a.name}\` | ${cell(a.description)} |`)
			].join('\n')
		);
	}

	return blocks.join('\n\n');
}

function apiMarkdown(api: ComponentApi): string {
	return api.parts.map(partSection).join('\n\n');
}

/** Not a table cell, so a `|` stays as it is. */
function oneLine(text: string): string {
	return text.replace(/\s*\n\s*/g, ' ').trim();
}

/**
 * One part in a few lines: the props as `name: type = default`, then the data
 * attributes by name. No descriptions, which are most of the size of the full
 * tables; the per-page markdown keeps them.
 */
function compactPart(part: ApiPart): string {
	const lines = [`### ${part.name}`];
	if (part.props.length > 0) {
		const props = part.props.map((prop) => {
			const optional = prop.required ? '' : '?';
			const def = prop.default ? ` = ${oneLine(prop.default)}` : '';
			return `\`${prop.name}${optional}: ${oneLine(prop.type)}${def}\``;
		});
		lines.push(`Props: ${props.join(', ')}`);
	}
	if (part.dataAttributes.length > 0) {
		lines.push(`Data attributes: ${part.dataAttributes.map((a) => `\`${a.name}\``).join(', ')}`);
	}
	return lines.join('\n');
}

/** The section that starts at `## <heading>`, up to the next h2. */
function section(body: string, heading: string): string | null {
	const match = body.match(new RegExp(`^## ${heading}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'));
	return match ? match[1].trim() : null;
}

/**
 * A short form of one docs page for `/llms-small.txt`: the title, the
 * description, the anatomy example, and the API with no descriptions. About a
 * seventh of the size of the full page, so the whole library (about 30k tokens)
 * fits in one context window. `fullPage` is the link to the full text of the page. Returns null
 * for a slug with no markdown behind it.
 */
export function pageSummary(slug: string, fullPage: string): string | null {
	const source = pages[`/src/content/${slug}/index.md`];
	if (source === undefined) return null;

	const imports = importMap(source, slug);
	const { title, description, body } = parsePageSource(source);
	const blocks = [`## ${title}`];
	if (description) blocks.push(description);

	const anatomy = section(body, 'Anatomy')?.match(/```svelte\n[\s\S]*?```/)?.[0];
	if (anatomy) blocks.push(anatomy);

	for (const [, name] of body.matchAll(/<ApiReference\s+api=\{([\w$]+)\}\s*\/>/g)) {
		const api = apis[imports[name]]?.default;
		if (api) blocks.push(api.parts.map(compactPart).join('\n\n'));
	}

	blocks.push(`Full page: ${fullPage}`);
	return blocks.join('\n\n');
}

function fence(lang: string, code: string): string {
	return `\`\`\`${lang}\n${code.trim()}\n\`\`\``;
}

/**
 * The plain-markdown form of one docs page. Returns null for a slug with no
 * markdown behind it (`/docs/releases` is generated from the changelog).
 */
export function pageMarkdown(slug: string): string | null {
	const source = pages[`/src/content/${slug}/index.md`];
	if (source === undefined) return null;

	const imports = importMap(source, slug);

	// parsePageSource drops the frontmatter (the title is already an h1), the
	// script block and <PageActions />, and normalises the line endings every
	// pattern below anchors on.
	return (
		parsePageSource(source)
			.body // A demo is a live example plus its source; in markdown only the source
			// survives, which is also the part a reader would copy.
			.replace(/<Demo\s+source=\{([\w$]+)\}[\s\S]*?<\/Demo>/g, (whole, name: string) => {
				const code = demos[imports[name]];
				return code === undefined ? whole : fence('svelte', code);
			})
			.replace(/<ApiReference\s+api=\{([\w$]+)\}\s*\/>/g, (whole, name: string) => {
				const api = apis[imports[name]]?.default;
				return api === undefined ? whole : apiMarkdown(api);
			})
			// `<DemoApp>` holds what the demos of a page share, such as a provider. It has no text.
			.replace(/^<\/?DemoApp>$/gm, '')
			// The tabbed install card collapses to one command: pnpm, the same default
			// the card itself shows before the reader picks a manager.
			.replace(
				/<InstallCommand\s+pkg="([^"]+)"\s*\/>/g,
				(_whole, pkg: string) => `\`\`\`bash\npnpm add ${pkg}\n\`\`\``
			)
			.replace(/\n{3,}/g, '\n\n')
			.trimStart()
	);
}
