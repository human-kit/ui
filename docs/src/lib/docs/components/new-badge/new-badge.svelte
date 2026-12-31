<script lang="ts">
	let { class: className = '' }: { class?: string } = $props();
</script>

<!-- Less high than the line it sits in, so a row keeps its height. `shrink-0`: in a narrow row the
     title truncates, not this. -->
<span
	class={[
		'shrink-0 font-sans text-[0.625rem] leading-3.5 font-medium text-new normal-case',
		className
	]}
>
	New
</span>
