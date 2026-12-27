import { Node, type Mark, type Schema } from '../model/index.js';

import { Selection, type TextSelection } from './selection.js';
import { Transaction } from './transaction.js';
import type { Plugin, StateField } from './plugin.js';

function bind<T extends (...args: never) => unknown>(f: T, self: any): T {
	return self && f ? (f.bind(self) as T) : f;
}

class FieldDesc<T> {
	init: (config: EditorStateConfig, instance: EditorState) => T;
	apply: (tr: Transaction, value: T, oldState: EditorState, newState: EditorState) => T;

	constructor(
		readonly name: string,
		desc: StateField<any>,
		self?: any
	) {
		this.init = bind(desc.init, self);
		this.apply = bind(desc.apply, self);
	}
}

const baseFields = [
	new FieldDesc<Node>('doc', {
		init(config) {
			return config.doc || config.schema!.topNodeType.createAndFill();
		},
		apply(tr) {
			return tr.doc;
		}
	}),

	new FieldDesc<Selection>('selection', {
		init(config, instance) {
			return config.selection || Selection.atStart(instance.doc);
		},
		apply(tr) {
			return tr.selection;
		}
	}),

	new FieldDesc<readonly Mark[] | null>('storedMarks', {
		init(config) {
			return config.storedMarks || null;
		},
		apply(tr, _marks, _old, state) {
			return (state.selection as TextSelection).$cursor ? tr.storedMarks : null;
		}
	}),

	new FieldDesc<number>('scrollToSelection', {
		init() {
			return 0;
		},
		apply(tr, prev) {
			return tr.scrolledIntoView ? prev + 1 : prev;
		}
	})
];

// Object wrapping the part of a state object that stays the same
// across transactions. Stored in the state's `config` property.
class Configuration {
	fields: FieldDesc<any>[];
	plugins: Plugin[] = [];
	pluginsByKey: { [key: string]: Plugin } = Object.create(null);

	constructor(
		readonly schema: Schema,
		plugins?: readonly Plugin[]
	) {
		this.fields = baseFields.slice();
		if (plugins)
			plugins.forEach((plugin) => {
				if (this.pluginsByKey[plugin.key])
					throw new RangeError('Adding different instances of a keyed plugin (' + plugin.key + ')');
				this.plugins.push(plugin);
				this.pluginsByKey[plugin.key] = plugin;
				if (plugin.spec.state)
					this.fields.push(new FieldDesc<any>(plugin.key, plugin.spec.state, plugin));
			});
	}
}

export interface EditorStateConfig {
	schema?: Schema;

	doc?: Node;

	selection?: Selection;

	storedMarks?: readonly Mark[] | null;

	plugins?: readonly Plugin[];
}

export class EditorState {
	constructor(/** @internal */ readonly config: Configuration) {}

	declare doc: Node;

	declare selection: Selection;

	declare storedMarks: readonly Mark[] | null;

	get schema(): Schema {
		return this.config.schema;
	}

	get plugins(): readonly Plugin[] {
		return this.config.plugins;
	}

	apply(tr: Transaction): EditorState {
		return this.applyTransaction(tr).state;
	}

	/** @internal */ filterTransaction(tr: Transaction, ignore = -1) {
		for (let i = 0; i < this.config.plugins.length; i++)
			if (i != ignore) {
				const plugin = this.config.plugins[i];
				if (plugin.spec.filterTransaction && !plugin.spec.filterTransaction.call(plugin, tr, this))
					return false;
			}
		return true;
	}

	applyTransaction(rootTr: Transaction): {
		state: EditorState;
		transactions: readonly Transaction[];
	} {
		if (!this.filterTransaction(rootTr)) return { state: this, transactions: [] };

		const trs = [rootTr];
		let newState = this.applyInner(rootTr);
		let seen = null;
		// This loop repeatedly gives plugins a chance to respond to
		// transactions as new transactions are added, making sure to only
		// pass the transactions the plugin did not see before.
		for (;;) {
			let haveNew = false;
			for (let i = 0; i < this.config.plugins.length; i++) {
				const plugin = this.config.plugins[i];
				if (plugin.spec.appendTransaction) {
					const n = seen ? seen[i].n : 0;
					const oldState = seen ? seen[i].state : this;
					const tr =
						n < trs.length &&
						plugin.spec.appendTransaction.call(plugin, n ? trs.slice(n) : trs, oldState, newState);
					if (tr && newState.filterTransaction(tr, i)) {
						tr.setMeta('appendedTransaction', rootTr);
						if (!seen) {
							seen = [];
							for (let j = 0; j < this.config.plugins.length; j++)
								seen.push(j < i ? { state: newState, n: trs.length } : { state: this, n: 0 });
						}
						trs.push(tr);
						newState = newState.applyInner(tr);
						haveNew = true;
					}
					if (seen) seen[i] = { state: newState, n: trs.length };
				}
			}
			if (!haveNew) return { state: newState, transactions: trs };
		}
	}

	/** @internal */ applyInner(tr: Transaction) {
		if (!tr.before.eq(this.doc)) throw new RangeError('Applying a mismatched transaction');
		const newInstance = new EditorState(this.config);
		const fields = this.config.fields;
		for (let i = 0; i < fields.length; i++) {
			const field = fields[i];
			(newInstance as any)[field.name] = field.apply(
				tr,
				(this as any)[field.name],
				this,
				newInstance
			);
		}
		return newInstance;
	}

	get tr(): Transaction {
		return new Transaction(this);
	}

	toJSON(pluginFields?: { [name: string]: Plugin }): any {
		const { doc, selection, storedMarks } = this;
		const result: any = { doc: doc.toJSON(), selection: selection.toJSON() };
		if (storedMarks) result.storedMarks = storedMarks.map((mark) => mark.toJSON());
		// `JSON.stringify` gives the name of the property here.
		if (typeof pluginFields != 'object') return result;
		for (const name in pluginFields) {
			const plugin = pluginFields[name];
			const toJSON = plugin.spec.state?.toJSON;
			if (toJSON) result[name] = toJSON.call(plugin, (this as any)[plugin.key]);
		}
		return result;
	}

	static create(config: EditorStateConfig) {
		const $config = new Configuration(
			config.doc ? config.doc.type.schema : config.schema!,
			config.plugins
		);
		const instance = new EditorState($config);
		for (let i = 0; i < $config.fields.length; i++)
			(instance as any)[$config.fields[i].name] = $config.fields[i].init(config, instance);
		return instance;
	}

	reconfigure(config: { plugins?: readonly Plugin[] }) {
		const $config = new Configuration(this.schema, config.plugins);
		const fields = $config.fields;
		const instance = new EditorState($config);
		for (let i = 0; i < fields.length; i++) {
			const name = fields[i].name;
			(instance as any)[name] = Object.hasOwn(this, name)
				? (this as any)[name]
				: fields[i].init(config, instance);
		}
		return instance;
	}
}
