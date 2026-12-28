<script lang="ts">
	import { Button, Input } from '@human-kit/ui';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import type { Check as Item } from './checks';
	import { annotate, mark, resultOf } from './results.svelte';
	import { t } from './ui.svelte';

	let { check }: { check: Item } = $props();

	const result = $derived(resultOf(check));
	const text = $derived(t(check.es, check.en));
</script>

<li class="k-check-item" data-check={check.id} data-state={result?.state}>
	<div class="flex items-start gap-2">
		<bdi class="k-check-text min-w-0 flex-1">{text}</bdi>
		<div class="flex shrink-0">
			<Button.Root
				class="k-answer"
				aria-pressed={result?.state === 'ok'}
				aria-label={`${t('Anda', 'Works')}: ${text}`}
				title={t('Anda', 'Works')}
				onclick={() => mark(check, 'ok')}
			>
				<Check class="size-3.5" />
			</Button.Root>
			<Button.Root
				class="k-answer k-answer-bad"
				aria-pressed={result?.state === 'bad'}
				aria-label={`${t('Falla', 'Fails')}: ${text}`}
				title={t('Falla', 'Fails')}
				onclick={() => mark(check, 'bad')}
			>
				<X class="size-3.5" />
			</Button.Root>
		</div>
	</div>
	{#if result?.state === 'bad'}
		<Input
			class="k-input mt-1 w-full"
			value={result.note ?? ''}
			placeholder={t('¿Qué pasó?', 'What happened?')}
			aria-label={t('Qué pasó', 'What happened')}
			oninput={(event) => annotate(check, event.currentTarget.value)}
		/>
	{/if}
</li>
