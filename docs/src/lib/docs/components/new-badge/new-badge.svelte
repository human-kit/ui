<script lang="ts">
	let { class: className = '' }: { class?: string } = $props();
</script>

<!-- 16px high, less than the line it sits in, so a row keeps its height. `shrink-0`: in a narrow
     row the title truncates, not the badge. -->
<span
	class={[
		'inline-flex h-4 shrink-0 items-center rounded-[8px] border border-transparent bg-new-badge px-1.5 font-sans text-[0.625rem] leading-3.5 font-medium text-new-badge-foreground normal-case',
		className
	]}
>
	New
</span>
