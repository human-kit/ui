import { Fragment } from './fragment.js';
import type { NodeType } from './schema.js';

type MatchEdge = { type: NodeType; next: ContentMatch };

export class ContentMatch {
	/** @internal */ readonly next: MatchEdge[] = [];
	/** @internal */ readonly wrapCache: (NodeType | readonly NodeType[] | null)[] = [];

	constructor(readonly validEnd: boolean) {}

	/** Reads a content expression, such as `paragraph block*`. */
	static parse(expression: string, types: { readonly [name: string]: NodeType }): ContentMatch {
		return expression.trim() ? toMatch(readExpression(expression, types)) : ContentMatch.empty;
	}

	matchType(type: NodeType): ContentMatch | null {
		for (let i = 0; i < this.next.length; i++)
			if (this.next[i].type == type) return this.next[i].next;
		return null;
	}

	matchFragment(frag: Fragment, start = 0, end = frag.childCount): ContentMatch | null {
		let cur: ContentMatch | null = this;
		for (let i = start; cur && i < end; i++) cur = cur.matchType(frag.child(i).type);
		return cur;
	}

	/** @internal */ get inlineContent() {
		return this.next.length != 0 && this.next[0].type.isInline;
	}

	get defaultType(): NodeType | null {
		for (let i = 0; i < this.next.length; i++) {
			const { type } = this.next[i];
			if (!(type.isText || type.hasRequiredAttrs())) return type;
		}
		return null;
	}

	/** @internal */ compatible(other: ContentMatch) {
		for (let i = 0; i < this.next.length; i++)
			for (let j = 0; j < other.next.length; j++)
				if (this.next[i].type == other.next[j].type) return true;
		return false;
	}

	fillBefore(after: Fragment, toEnd = false, startIndex = 0): Fragment | null {
		const seen: ContentMatch[] = [this];
		function search(match: ContentMatch, types: readonly NodeType[]): Fragment | null {
			const finished = match.matchFragment(after, startIndex);
			if (finished && (!toEnd || finished.validEnd))
				return Fragment.from(types.map((tp) => tp.createAndFill()!));

			for (let i = 0; i < match.next.length; i++) {
				const { type, next } = match.next[i];
				if (!(type.isText || type.hasRequiredAttrs()) && seen.indexOf(next) == -1) {
					seen.push(next);
					const found = search(next, types.concat(type));
					if (found) return found;
				}
			}
			return null;
		}

		return search(this, []);
	}

	findWrapping(target: NodeType): readonly NodeType[] | null {
		for (let i = 0; i < this.wrapCache.length; i += 2)
			if (this.wrapCache[i] == target) return this.wrapCache[i + 1] as readonly NodeType[] | null;
		const computed = this.computeWrapping(target);
		this.wrapCache.push(target, computed);
		return computed;
	}

	/** @internal */ computeWrapping(target: NodeType): readonly NodeType[] | null {
		type Active = { match: ContentMatch; type: NodeType | null; via: Active | null };
		const seen = Object.create(null);
		const active: Active[] = [{ match: this, type: null, via: null }];
		while (active.length) {
			const current = active.shift()!;
			const match = current.match;
			if (match.matchType(target)) {
				const result: NodeType[] = [];
				for (let obj: Active = current; obj.type; obj = obj.via!) result.push(obj.type);
				return result.reverse();
			}
			for (let i = 0; i < match.next.length; i++) {
				const { type, next } = match.next[i];
				if (
					!type.isLeaf &&
					!type.hasRequiredAttrs() &&
					!(type.name in seen) &&
					(!current.type || next.validEnd)
				) {
					active.push({ match: type.contentMatch, type, via: current });
					seen[type.name] = true;
				}
			}
		}
		return null;
	}

	get edgeCount() {
		return this.next.length;
	}

	edge(n: number): MatchEdge {
		if (n >= this.next.length) throw new RangeError(`There's no ${n}th edge in this content match`);
		return this.next[n];
	}

	static empty = new ContentMatch(true);
}

/** An edge of the automaton. An edge with no type takes no node. */
type Edge = { type?: NodeType; to: number };

/**
 * Makes the states of a content expression: a list of edges for each state. The first state is the
 * start and the last one is the end. The order of the edges is the order of the expression, because
 * the content that fills a node takes the first edge that fits.
 */
function readExpression(expression: string, types: { readonly [name: string]: NodeType }) {
	/** Adds a part of the expression after a state, and returns the edges that leave it. */
	type Part = (from: number) => Edge[];

	const tokens = expression.match(/\w+|\S/g)!;
	const states: Edge[][] = [[]];
	let inline: boolean | null = null;

	const fail = (message: string): never => {
		throw new SyntaxError(`${message} (in content expression '${expression}')`);
	};
	const eat = (token: string) => tokens[0] == token && !!tokens.shift();
	const state = () => states.push([]) - 1;
	const edge = (from: number, to = -1, type?: NodeType) => {
		const added = { type, to };
		states[from].push(added);
		return added;
	};
	const connect = (edges: Edge[], to: number) => edges.forEach((edge) => (edge.to = to));

	const choice = (): Part => {
		const parts: Part[] = [];
		do {
			parts.push(sequence());
		} while (eat('|'));
		return (from) => parts.flatMap((part) => part(from));
	};
	const sequence = (): Part => {
		const parts: Part[] = [];
		do {
			parts.push(repeated());
		} while (tokens.length && !/[|)]/.test(tokens[0]));
		return (from) => {
			let edges = parts[0](from);
			for (const part of parts.slice(1)) {
				const next = state();
				connect(edges, next);
				edges = part(next);
			}
			return edges;
		};
	};
	const repeated = (): Part => {
		let part = atom();
		for (;;) {
			const inner = part;
			if (eat('+')) {
				part = (from) => {
					const loop = state();
					connect(inner(from), loop);
					connect(inner(loop), loop);
					return [edge(loop)];
				};
			} else if (eat('*')) {
				part = (from) => {
					const loop = state();
					edge(from, loop);
					connect(inner(loop), loop);
					return [edge(loop)];
				};
			} else if (eat('?')) {
				part = (from) => [edge(from), ...inner(from)];
			} else if (eat('{')) {
				const min = number();
				const max = !eat(',') ? min : tokens[0] == '}' ? Infinity : number();
				if (!eat('}')) fail('Unclosed braced range');
				part = (from) => {
					for (let i = 0; i < (max == Infinity ? min : max); i++) {
						const next = state();
						if (i >= min) edge(from, next);
						connect(inner(from), next);
						from = next;
					}
					if (max == Infinity) connect(inner(from), from);
					return [edge(from)];
				};
			} else {
				return part;
			}
		}
	};
	const number = () => {
		const value = Number(tokens.shift());
		return Number.isNaN(value) ? fail('Expected a number') : value;
	};
	const atom = (): Part => {
		if (eat('(')) {
			const part = choice();
			if (!eat(')')) fail('Missing closing paren');
			return part;
		}
		const name = tokens.shift() ?? '';
		const found = types[name]
			? [types[name]]
			: Object.values(types).filter((type) => type.isInGroup(name));
		if (!found.length) fail(`No node type or group '${name}' found`);
		for (const type of found) {
			inline ??= type.isInline;
			if (inline != type.isInline) fail('Mixing inline and block content');
		}
		return (from) => found.map((type) => edge(from, -1, type));
	};

	const part = choice();
	if (tokens.length) fail('Unexpected trailing text');
	const edges = part(0);
	connect(edges, state());
	return { states, fail };
}

/** Makes the deterministic automaton: each match is a set of the states. */
function toMatch({ states, fail }: ReturnType<typeof readExpression>): ContentMatch {
	const matches: { [states: string]: ContentMatch } = {};

	/** The states that the edges with no type lead to. */
	const reach = (state: number, found: number[] = []) => {
		if (found.includes(state)) return found;
		const edges = states[state];
		// A state with only one such edge is not a choice, thus it stays out of the set.
		if (edges.length != 1 || edges[0].type) found.push(state);
		for (const { type, to } of edges) if (!type) reach(to, found);
		return found;
	};
	const explore = (set: number[]): ContentMatch => {
		const key = set.sort((a, b) => b - a).join();
		if (matches[key]) return matches[key];
		const match = (matches[key] = new ContentMatch(set.includes(states.length - 1)));
		const targets = new Map<NodeType, Set<number>>();
		for (const state of set) {
			for (const { type, to } of states[state]) {
				if (!type) continue;
				if (!targets.has(type)) targets.set(type, new Set());
				for (const target of reach(to)) targets.get(type)!.add(target);
			}
		}
		for (const [type, target] of targets) match.next.push({ type, next: explore([...target]) });
		if (!match.validEnd && match.next.every(({ type }) => type.isText || type.hasRequiredAttrs())) {
			fail('A required position can only hold nodes that the editor cannot make');
		}
		return match;
	};
	return explore(reach(0));
}
