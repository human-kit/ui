<script lang="ts">
	import { untrack } from 'svelte';
	import type { ProgressLabelProps } from '../types.js';
	import { useProgressContext } from '../root/context.js';

	/**
	 * Progress.Label — the name of the task.
	 *
	 * It registers its id with the root, which gives it to the progress bar as `aria-labelledby`.
	 * A bare text beside the bar leaves the bar unnamed: a `role="progressbar"` takes its name
	 * from `aria-labelledby` or `aria-label`, never from the text near it. It renders a `<span>`
	 * and not a `<label>`, because a `<label>` names a form control, and a progress bar is none.
	 */
	let { children, class: className = '', id: idProp, ...restProps }: ProgressLabelProps = $props();

	const progress = useProgressContext('Progress.Label');
	const generatedId = $props.id();
	const id = $derived(idProp ?? generatedId);

	// Register during setup, not in the first run of the effect: a state write in an effect while
	// the page mounts makes each later effect of the flush copy the earlier writes, and a page of
	// progress bars paid that once per label. The effect re-registers when the id changes, and its
	// teardown unregisters on destroy.
	let unregister = progress.registerLabel(untrack(() => id));
	let initialRun = true;
	$effect(() => {
		const current = id;
		if (!initialRun) unregister = progress.registerLabel(current);
		initialRun = false;
		return () => unregister();
	});
</script>

<span
	{...restProps}
	{id}
	class={className}
	data-progress-label="true"
	data-orientation={progress.orientation}
	data-progressing={progress.status === 'progressing' || undefined}
	data-complete={progress.status === 'complete' || undefined}
	data-indeterminate={progress.status === 'indeterminate' || undefined}
>
	{@render children?.()}
</span>
