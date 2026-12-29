// Types for the `#series` subpath import (see `imports` in package.json).
import type { Component } from 'svelte';

type Attributes = Record<string, unknown>;

declare const Series: Component<{
	/** The name of the series. An empty name gives no attribute. */
	name: string;
	/** The name of the shape of its points. */
	symbol?: string;
	/** The index of the series in its mark. */
	index: number;
	/** The renderer of the mark, from `pointRenderer`. */
	points: {
		read(series: number): {
			paths: Attributes[];
			points: unknown[];
			tag: string;
			attributes(i: number): Attributes;
		};
		attach(index: () => number): (group: Element) => void;
	};
}>;
export default Series;
