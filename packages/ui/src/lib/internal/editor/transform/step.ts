import type { Slice, Node } from '../model/index.js';

import { StepMap, type Mappable } from './map.js';

export abstract class Step {
	abstract apply(doc: Node): StepResult;

	getMap(): StepMap {
		return StepMap.empty;
	}

	abstract invert(doc: Node): Step;

	abstract map(mapping: Mappable): Step | null;

	merge(_other: Step): Step | null {
		return null;
	}

	/** @internal */ abstract readonly stepType: string;

	/** The step in the JSON format of ProseMirror: its type and its fields. */
	toJSON(): any {
		const json: Record<string, unknown> = { stepType: this.stepType };
		for (const [name, value] of Object.entries(this)) {
			if (name == 'slice' ? value.size : name != 'structure' || value) {
				json[name] = value instanceof Array ? value.map((step) => step.toJSON()) : toJSON(value);
			}
		}
		return json;
	}
}

const toJSON = (value: any) => (value && value.toJSON ? value.toJSON() : value);

export class StepResult {
	constructor(
		readonly doc: Node | null,
		readonly failed: string | null
	) {}

	static ok(doc: Node) {
		return new StepResult(doc, null);
	}

	static fail(message: string) {
		return new StepResult(null, message);
	}

	static fromReplace(doc: Node, from: number, to: number, slice: Slice) {
		try {
			return StepResult.ok(doc.replace(from, to, slice));
		} catch (e) {
			// A `ReplaceError`, also when the document comes from another copy of the classes.
			if ((e as Error).name == 'Error') return StepResult.fail((e as Error).message);
			throw e;
		}
	}
}
