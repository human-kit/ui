<!--
	A check of the types of `onChange`: the selection mode gives the shape of its value. `pnpm check` reads this
	file. It does not run.
-->
<script lang="ts">
	import { Root as SelectRoot } from '../index.parts.js';
	import { Root as ComboBoxRoot } from '../../combobox/index.parts.js';
	import type { SelectKey } from '../types.js';

	let { mode }: { mode: 'single' | 'multiple' } = $props();

	const one = (value: SelectKey | null) => String(value);
	const many = (values: SelectKey[]) => values.join();
	const wide = (value: SelectKey | SelectKey[] | null) => String(value);
</script>

<!-- Correct. -->
<SelectRoot onChange={(value) => one(value)} />
<SelectRoot selectionMode="single" onChange={(value) => one(value)} />
<SelectRoot selectionMode="multiple" onChange={(values) => many(values)} />
<SelectRoot selectionMode="multiple" onChange={wide} />
<SelectRoot selectionMode={mode} onChange={wide} />
<ComboBoxRoot onChange={(value) => one(value)} />
<ComboBoxRoot selectionMode="multiple" onChange={(values) => many(values)} />
<ComboBoxRoot selectionMode={mode} onChange={wide} />

<!-- Wrong. -->
<SelectRoot
	// @ts-expect-error one key or `null` in the single mode
	onChange={(value) => many(value)}
/>
<SelectRoot
	selectionMode="multiple"
	// @ts-expect-error an array in the multiple mode
	onChange={(values) => one(values)}
/>
<ComboBoxRoot
	// @ts-expect-error one value or `null` in the single mode
	onChange={(value) => many(value)}
/>
<ComboBoxRoot
	selectionMode="multiple"
	// @ts-expect-error an array in the multiple mode
	onChange={(values) => one(values)}
/>
