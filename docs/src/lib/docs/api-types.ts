// Shape of the api.json files that `pnpm run docs:api` writes (`scripts/gen-api.mjs` and
// `scripts/gen-chart-api.mjs`), and that <ApiReference> renders.

export interface ApiProp {
	name: string;
	type: string;
	required: boolean;
	default: string | null;
	description: string;
}

export interface ApiDataAttribute {
	name: string;
	description: string;
}

export interface ApiPart {
	name: string;
	description: string;
	/**
	 * The element that a chart part makes, when the part also takes the attributes of
	 * that element. `null` for a chart part that takes only its own props. The other
	 * components do not write it: each of their parts takes the native attributes.
	 */
	element?: string | null;
	props: ApiProp[];
	dataAttributes: ApiDataAttribute[];
}

export interface ComponentApi {
	component: string;
	parts: ApiPart[];
}
