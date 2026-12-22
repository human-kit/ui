import { describe, expect, it } from 'vitest';
import { Schema as ReferenceSchema } from 'prosemirror-model';
import { Schema } from '$lib/internal/editor/model/index.js';

const describeMatch = (match: any) => ({
	validEnd: match.validEnd,
	types: Array.from({ length: match.edgeCount }, (_, i) => match.edge(i).type.name)
});

/**
 * Walks the two automatons together. They can have a different number of states, because the
 * reference keeps some states two times, but each path must accept the same types in the same order.
 */
function expectSameMatch(own: any, reference: any, expression: string) {
	if (typeof own == 'string' || typeof reference == 'string') {
		expect(own, expression).toBe(reference);
		return;
	}
	const pairs = [[own, reference]];
	for (const [a, b] of pairs) {
		expect(describeMatch(a), expression).toEqual(describeMatch(b));
		for (let i = 0; i < a.edgeCount; i++) {
			const next = [a.edge(i).next, b.edge(i).next];
			if (!pairs.some((pair) => pair[0] == next[0] && pair[1] == next[1])) pairs.push(next);
		}
	}
}

function read(SchemaClass: any, content: string) {
	try {
		const schema = new SchemaClass({
			nodes: {
				doc: { content },
				a: { group: 'block', content: 'text*' },
				b: { group: 'block head', content: 'a*' },
				c: { group: 'block', content: 'b+' },
				d: { group: 'head' },
				needs: { group: 'strict', attrs: { value: {} } },
				text: { group: 'inline' },
				chip: { group: 'inline', inline: true }
			}
		});
		return schema.nodes.doc.contentMatch;
	} catch (error) {
		return (error as Error).name;
	}
}

const EXPRESSIONS = [
	'',
	' ',
	'a',
	'a b',
	'a*',
	'a+',
	'a?',
	'block*',
	'block+',
	'head block*',
	'a (b | c)*',
	'(a | b)+ c',
	'(a b)*',
	'(a b)+ d?',
	'(a? b)* c',
	'(a* b?)+',
	'(a | b*)* d',
	'a{2}',
	'a{0,2}',
	'a{1,3} b',
	'a{2,}',
	'(a | b){1,2} c',
	'(a b?){2} c*',
	'(a | block){0,3}',
	'inline*',
	'(text | chip)*',
	'chip text*',
	'needs?',
	'(needs | a)+',
	'a needs*',
	// These expressions have an error.
	'needs',
	'a needs',
	'missing',
	'a inline',
	'(a',
	'a)',
	'a{2',
	'a{x}',
	'a |',
	'*'
];

describe('content expressions', () => {
	it.each(EXPRESSIONS)('reads "%s" as the reference does', (expression) => {
		expectSameMatch(read(Schema, expression), read(ReferenceSchema, expression), expression);
	});

	it('reads random expressions as the reference does', () => {
		let seed = 7;
		const random = (max: number) => {
			seed = (seed * 48271) % 2147483647;
			return seed % max;
		};
		const pick = (list: string[]) => list[random(list.length)];
		const make = (depth: number): string => {
			const parts = Array.from({ length: 1 + random(3) }, () => {
				const atom =
					depth && random(3) == 0
						? `(${make(depth - 1)})`
						: pick(['a', 'b', 'c', 'd', 'block', 'head']);
				return atom + pick(['', '', '*', '+', '?', '{2}', '{1,2}', '{0,2}', '{1,}']);
			});
			return parts.join(pick([' ', ' ', ' | ']));
		};
		for (let i = 0; i < 400; i++) {
			const expression = make(2);
			expectSameMatch(read(Schema, expression), read(ReferenceSchema, expression), expression);
		}
	});
});
