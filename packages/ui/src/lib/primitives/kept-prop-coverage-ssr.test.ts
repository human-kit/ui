import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const LIB = join(import.meta.dirname, '..');

/** The props that a component only gives to the parent: it keeps a copy of its own to read. */
const OUTPUTS = new Set(['element', 'context', 'manager', 'triggerRef']);

/** The other props that need no `keptProp`, and why. */
const EXEMPT: Record<string, string> = {
	'mention/root/mention-root.svelte open': 'an output: the component does not read it',
	'sortable/item/sortable-item-end.svelte renders': 'internal: its parent always binds it'
};

describe('the bindable props, in all of the library', () => {
	it('are written through `keptProp`, thus a spread that changes keeps the state', () => {
		const files = readdirSync(LIB, { recursive: true, encoding: 'utf8' })
			.map((file) => file.replaceAll('\\', '/'))
			.filter((file) => file.endsWith('.svelte') && !/test|bench/.test(file));
		const missing: string[] = [];
		let count = 0;
		for (const file of files) {
			const code = readFileSync(join(LIB, file), 'utf8');
			for (const [, prop, alias] of code.matchAll(/^\s*(\w+)(?:: (\w+))? = \$bindable/gm)) {
				if (OUTPUTS.has(prop) || EXEMPT[`${file} ${prop}`]) continue;
				count++;
				const kept = new RegExp(
					`keptProp\\(\\s*\\(\\) => \\[(\\w+)\\.valueOf\\(\\), \\1\\],\\s*'${prop}'`
				);
				// A part that writes the binding itself never assigns the prop (see `writeBindable`).
				const assigned = new RegExp(`(?<![\\w.])${alias ?? prop} = (?!\\$bindable)`).test(
					code.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')
				);
				if (assigned && !kept.test(code)) missing.push(`${file} ${prop}`);
			}
		}
		expect(missing, 'use keptProp').toEqual([]);
		expect(count).toBeGreaterThan(50);
	});
});
