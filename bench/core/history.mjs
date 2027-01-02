// One JSON file per released version. The folder is a parameter: nothing here knows the layout
// of a repository.
//
//   {
//     "schema": 1,
//     "version": "1.2.3",
//     "date": "2027-01-01T00:00:00.000Z",
//     "commit": "<sha>" | null,
//     "machine": { ... },          the machine of the last run that wrote the file
//     "toolchain": { ... },        what can move a deterministic value between two runs
//     "calibration": { ... },      timings of a workload that does not use the library
//     "components": {
//       "<name>": { "values": { "<metric>": 123 | { "value": 1.2, "relative": 0.4 } },
//                   "errors": { "<group>": "why it could not be measured" } },
//       "<name>": { "absent": "why this version does not have it" }
//     },
//     "verdict": null | { "against": "1.2.2", "status": "pass", "complete": true, "cells": [] }
//   }
//
// A value that does not exist is absent from the file, never zero.

import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	renameSync,
	writeFileSync
} from 'node:fs';
import { join } from 'node:path';
import { compareVersions, parseVersion } from './semver.mjs';
import { sameLine, toolchainLine } from './toolchain.mjs';

export const SCHEMA = 1;

export const historyFile = (dir, version) => {
	parseVersion(version);
	return join(dir, `${version}.json`);
};

export const emptyHistory = (version) => ({
	schema: SCHEMA,
	version,
	date: null,
	commit: null,
	machine: null,
	toolchain: null,
	calibration: null,
	components: {},
	verdict: null
});

export function readHistory(dir, version) {
	const file = historyFile(dir, version);
	if (!existsSync(file)) return null;
	const data = JSON.parse(readFileSync(file, 'utf8'));
	if (data.schema !== SCHEMA) {
		throw new Error(`${file}: schema ${data.schema}, and this code reads schema ${SCHEMA}`);
	}
	return data;
}

/** All the versions of the folder, oldest first. */
export function listHistory(dir) {
	if (!existsSync(dir)) return [];
	return readdirSync(dir)
		.filter((name) => /^\d+\.\d+\.\d+\.json$/.test(name))
		.map((name) => name.slice(0, -'.json'.length))
		.sort(compareVersions);
}

const sorted = (object) =>
	Object.fromEntries(Object.entries(object).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

// One line per component: a diff shows which components moved, and the file stays small.
export function serializeHistory(history) {
	const head = { ...history };
	delete head.components;
	delete head.verdict;
	const lines = Object.entries(head).map(
		([k, v]) => `\t${JSON.stringify(k)}: ${JSON.stringify(v)}`
	);
	const components = Object.entries(sorted(history.components)).map(
		([name, entry]) => `\t\t${JSON.stringify(name)}: ${JSON.stringify(entry)}`
	);
	lines.push(`\t"components": {\n${components.join(',\n')}\n\t}`);
	const verdict = history.verdict;
	if (!verdict) lines.push('\t"verdict": null');
	else {
		const { cells = [], ...rest } = verdict;
		const body = Object.entries(rest).map(
			([k, v]) => `\t\t${JSON.stringify(k)}: ${JSON.stringify(v)}`
		);
		const rows = cells.map((cell) => `\t\t\t${JSON.stringify(cell)}`).join(',\n');
		body.push(`\t\t"cells": [${rows ? `\n${rows}\n\t\t` : ''}]`);
		lines.push(`\t"verdict": {\n${body.join(',\n')}\n\t}`);
	}
	return `{\n${lines.join(',\n')}\n}\n`;
}

export function writeHistory(dir, history) {
	mkdirSync(dir, { recursive: true });
	const file = historyFile(dir, history.version);
	// Written aside and renamed, so that a stopped run never leaves half a file.
	writeFileSync(`${file}.tmp`, serializeHistory(history));
	renameSync(`${file}.tmp`, file);
	return file;
}

// Whether some value of `base` has no new value in `patch`, and no reason why it has none.
const losesValues = (base, patch) =>
	Object.entries(base.components).some(([name, old]) => {
		const next = patch.components?.[name];
		if (next?.absent) return false;
		return Object.keys(old.values ?? {}).some(
			(metric) => next?.values?.[metric] == null && !next?.errors?.[metric.split('.')[0]]
		);
	});

/**
 * Adds the values of `patch` to `base`: a run that measured some metrics keeps the others. It
 * keeps nothing from another line of the toolchain, and refuses when that would lose a value.
 */
export function mergeHistory(base, patch, breaking) {
	const from = toolchainLine(base.toolchain, breaking);
	const to = toolchainLine(patch.toolchain, breaking);
	const moved = !sameLine(from, to);
	if (moved && losesValues(base, patch)) {
		throw new Error(
			`${base.version} was measured with ${from}, and these values with ${to}: one file does not hold both. Measure all its groups in one run, or write to an empty folder.`
		);
	}
	const merged = { ...base };
	for (const key of ['date', 'commit', 'machine', 'toolchain', 'calibration', 'verdict']) {
		if (patch[key] != null) merged[key] = patch[key];
	}
	merged.components = { ...base.components };
	for (const [name, entry] of Object.entries(patch.components ?? {})) {
		const old = merged.components[name];
		if (!old || entry.absent || old.absent || moved) {
			merged.components[name] = entry;
			continue;
		}
		const errors = { ...old.errors, ...entry.errors };
		// A group that has values now does not keep the error of an earlier run.
		for (const metric of Object.keys(entry.values ?? {})) {
			const group = metric.split('.')[0];
			if (!entry.errors?.[group]) delete errors[group];
		}
		merged.components[name] = {
			// The old order stays: merging a file with itself must not rewrite its lines.
			values: { ...old.values, ...entry.values },
			...(Object.keys(errors).length ? { errors } : {})
		};
	}
	return merged;
}
