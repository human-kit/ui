// The rule that makes a new component come with its benchmark.

import { libraryImports } from './stub-plugin.mjs';
import { PACKAGE } from './paths.mjs';

const specifierOf = (subpath) => (subpath === '.' ? PACKAGE : `${PACKAGE}${subpath.slice(1)}`);

/**
 * Returns the problems found, as sentences. Everything comes in as data:
 *   exports     the subpaths of the `exports` of the package
 *   chartParts  the members of the `Chart` namespace
 *   components  the registry, `covers` already resolved: { <name>: { covers } }
 *   demos       { <name>: source } of the demo files
 *   waivers     { <subpath or "chart.Part">: reason }
 */
export function coverageProblems({ exports, chartParts, components, demos, waivers }) {
	const problems = [];
	const covered = new Set();

	for (const [name, { covers }] of Object.entries(components)) {
		const source = demos[name];
		if (source === undefined) {
			problems.push(
				`"${name}" is in bench/components.mjs, and bench/demos/${name}.svelte does not exist.`
			);
			continue;
		}
		const imports = new Set(libraryImports(source).map((item) => item.spec));
		for (const subpath of covers) {
			if (!exports.includes(subpath)) {
				problems.push(`"${name}" covers "${subpath}", and the package does not export it.`);
			} else if (!imports.has(specifierOf(subpath))) {
				problems.push(
					`"${name}" covers "${subpath}", and its demo does not import ${specifierOf(subpath)}.`
				);
			} else covered.add(subpath);
		}
	}
	for (const name of Object.keys(demos)) {
		if (!components[name]) {
			problems.push(`bench/demos/${name}.svelte has no entry in bench/components.mjs.`);
		}
	}

	const parts = new Set();
	for (const source of Object.values(demos)) {
		for (const [, part] of source.matchAll(/<Chart\.([A-Za-z]+)/g)) parts.add(part);
	}

	const targets = [
		...exports.filter((subpath) => subpath !== './package.json').map((s) => [s, covered.has(s)]),
		...chartParts.map((part) => [`chart.${part}`, parts.has(part)])
	];
	for (const [target, done] of targets) {
		const reason = waivers[target];
		if (reason !== undefined && (typeof reason !== 'string' || !reason.trim())) {
			problems.push(`The waiver of "${target}" needs a reason.`);
		} else if (done && reason !== undefined) {
			problems.push(`"${target}" has a demo: remove its waiver.`);
		} else if (!done && reason === undefined) {
			problems.push(
				`"${target}" has no benchmark: add bench/demos/<name>.svelte and an entry in bench/components.mjs, or a waiver with its reason in bench/waivers.json.`
			);
		}
	}
	const known = new Set(targets.map(([target]) => target));
	for (const target of Object.keys(waivers)) {
		if (!known.has(target)) problems.push(`The waiver of "${target}" matches nothing.`);
	}
	return problems;
}
