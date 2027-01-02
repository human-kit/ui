// Content shared by the demos. It is the same in the real and the stubbed app, so its weight
// cancels out.

export const fruits = [
	'Apple',
	'Banana',
	'Cherry',
	'Date',
	'Elderberry',
	'Fig',
	'Grape',
	'Honeydew'
].map((label) => ({ id: label.toLowerCase(), label }));

export const files = [
	{
		id: 'documents',
		title: 'Documents',
		children: [
			{ id: 'resume', title: 'Resume' },
			{ id: 'letter', title: 'Letter' }
		]
	},
	{ id: 'photos', title: 'Photos', children: [{ id: 'trip', title: 'Trip' }] },
	{ id: 'notes', title: 'Notes' }
];

export const portrait =
	'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="40" height="40"%3E%3Ccircle cx="20" cy="20" r="20" fill="%23888"/%3E%3C/svg%3E';

export const rows = Array.from({ length: 20 }, (_, i) => ({
	id: `row-${i + 1}`,
	name: fruits[i % fruits.length].label,
	city: ['Bogota', 'Lima', 'Quito'][i % 3],
	amount: (i * 37) % 900
}));

export const groups = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];

/** `count` points per group, with a value that moves with `shift`. */
export const points = (count, shift = 0) =>
	Array.from({ length: count }, (_, i) => {
		const v = (i * 31 + shift * 7) % 97;
		return {
			x: groups[i % groups.length],
			n: i,
			y: v + 10,
			a: v,
			b: v + 30,
			v: v + 1,
			s: i % 2 ? 'Web' : 'App'
		};
	});

export const months = (shift = 0) =>
	['Docs', 'Blog'].flatMap((s, k) =>
		Array.from({ length: 12 }, (_, i) => ({
			x: new Date(2025, i, 1),
			y: ((i * 17 + k * 11 + shift * 5) % 40) + 10,
			s
		}))
	);

export const links = [
	{ a: 'Visit', b: 'Sign up', v: 30 },
	{ a: 'Visit', b: 'Leave', v: 50 },
	{ a: 'Sign up', b: 'Buy', v: 12 },
	{ a: 'Sign up', b: 'Leave', v: 18 }
];

export const nodes = [
	{ id: 'all', parent: '', v: 0 },
	{ id: 'web', parent: 'all', v: 0 },
	{ id: 'app', parent: 'all', v: 0 },
	{ id: 'docs', parent: 'web', v: 30 },
	{ id: 'blog', parent: 'web', v: 20 },
	{ id: 'ios', parent: 'app', v: 25 },
	{ id: 'android', parent: 'app', v: 25 }
];
