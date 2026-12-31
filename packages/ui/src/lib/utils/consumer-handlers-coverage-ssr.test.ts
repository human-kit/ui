import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'svelte/compiler';
import { describe, expect, it } from 'vitest';
import { fieldAttributes } from '../field/root/field-part.js';
import type { FieldState } from '../field/root/field-state.svelte.js';

const LIB = join(import.meta.dirname, '..');

/** The parts whose type refuses the handler. A type in the same file needs no entry here. */
const REFUSED = new Set(
	[
		'table/checkbox/table-checkbox',
		'datagrid/checkbox/datagrid-checkbox',
		'tree/checkbox/tree-checkbox'
	].flatMap((file) => [`${file}.svelte onclick`, `${file}.svelte onkeydown`])
);

/** The parts that call each handler of the rest props by its name at run time. */
const FORWARDED = new Set(['timepicker/trigger/time-picker-trigger.svelte']);

/**
 * The parts whose spread after the rest props has state attributes and no handler: `class`, ids,
 * `aria-*` and `data-*`. Only the `{...}` check skips them; their own handlers are still checked.
 */
const STATE_ONLY = new Set([
	'carousel/viewport/carousel-viewport.svelte',
	'field/label/field-label.svelte',
	'form/root/form-root.svelte'
]);

type Node = { type: string; start: number; end: number; name: string; attributes?: Node[] };

/** Each element or component of the template, at any depth. */
function* elements(value: unknown): Generator<Node & { attributes: Node[] }> {
	if (!value || typeof value !== 'object') return;
	if ('attributes' in value && 'name' in value) yield value as Node & { attributes: Node[] };
	for (const child of Object.values(value)) yield* elements(child);
}

/**
 * A handler of the consumer that is in the rest props replaces ours when the spread comes last, and
 * never runs when it comes first. The part must take it out of the rest props, or call it.
 */
describe('the event handlers of the consumer, in all of the library', () => {
	// It parses each component: with all of them, a busy machine needs more than the 5 s of a test.
	it('run together with the ones of the part', { timeout: 30_000 }, () => {
		const files = readdirSync(LIB, { recursive: true, encoding: 'utf8' })
			.map((file) => file.replaceAll('\\', '/'))
			.filter((file) => file.endsWith('.svelte') && !/test|bench/.test(file));
		const missing: string[] = [];
		let count = 0;
		for (const file of files) {
			const code = readFileSync(join(LIB, file), 'utf8');
			const props = /let \{([\s\S]*?)\.\.\.(\w+)\s*\}(?:: [^=]+)? =\s*\$props\(\)/.exec(code);
			if (!props || FORWARDED.has(file)) continue;
			const [, own, rest] = props;
			// A part can give the rest props to its field first, and spread what the field returns.
			const derived = code.matchAll(
				new RegExp(`(?:const|let) (\\w+)[^=;]* =[^;]*\\b${rest}\\b`, 'g')
			);
			const spreads = [rest, ...Array.from(derived, ([, name]) => name)];
			for (const { attributes } of elements(parse(code, { modern: true }).fragment)) {
				const spread = attributes.findIndex(
					(item) =>
						item.type === 'SpreadAttribute' &&
						spreads.some((name) => code.slice(item.start, item.end).includes(name))
				);
				if (spread === -1) continue;
				// The names in another spread are not in the source, and after the rest props each of them
				// replaces a handler of the consumer. Such a part calls the handler by its name.
				const later = attributes.slice(spread + 1).some((item) => item.type === 'SpreadAttribute');
				if (later && !code.includes(`consumerPrevents(${rest}[`) && !STATE_ONLY.has(file)) {
					missing.push(`${file} {...}`);
				}
				attributes.forEach(({ name }, at) => {
					if (!/^on[a-z]+$/.test(name ?? '')) return;
					count++;
					if (new RegExp(`(^|,)\\s*${name}\\b`, 'm').test(own)) return;
					if (code.includes(`'${name}'`) || REFUSED.has(`${file} ${name}`)) return;
					if (at > spread && code.includes(`${rest}.${name}`)) return;
					missing.push(`${file} ${name}`);
				});
			}
		}
		expect(missing, 'call the handler of the consumer, see `consumerPrevents`').toEqual([]);
		expect(count).toBeGreaterThan(150);
	});

	// Keeps `STATE_ONLY` true for `Field.Label`: what the field spreads after the rest props has no
	// handler.
	it('has no handler in the attributes that the field spreads', () => {
		const field = { invalid: true, required: true, disabled: true } as FieldState;
		expect(Object.keys(fieldAttributes(field)).filter((name) => name.startsWith('on'))).toEqual([]);
	});
});
