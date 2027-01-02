<script lang="ts">
	import {
		Button,
		Reasoning,
		Shimmer,
		type ReasoningSource,
		type ReasoningStepStatus
	} from '@human-kit/ui';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import Brain from '@lucide/svelte/icons/brain';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Copy from '@lucide/svelte/icons/copy';
	import FileText from '@lucide/svelte/icons/file-text';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Search from '@lucide/svelte/icons/search';
	import Wrench from '@lucide/svelte/icons/wrench';
	import { onMount } from 'svelte';

	type Step = {
		id: string;
		kind: 'thinking' | 'search' | 'tool' | 'read';
		status: ReasoningStepStatus;
		label: string;
		duration?: number;
		sources?: ReasoningSource[];
		input?: string;
		output?: string;
		error?: string;
	};

	const ICONS = { thinking: Brain, search: Search, tool: Wrench, read: FileText };

	const THOUGHT =
		'The user asks for a weekend plan in Lisbon. First I need the weather, because the plan changes with rain. ' +
		'I will search for a forecast, then call the weather tool for exact numbers. ' +
		'Saturday looks dry, so the walk through Alfama goes first. Sunday has a chance of rain in the afternoon, ' +
		'thus the tile museum is a good indoor stop. I also want the opening hours of the museum, so I read its page. ' +
		'With the forecast and the hours, I can write the plan as two short lists, one per day.';

	let streaming = $state(false);
	let text = $state('');
	let steps = $state<Step[]>([]);
	let timers: ReturnType<typeof setTimeout>[] = [];

	function later(ms: number, run: () => void) {
		timers.push(setTimeout(run, ms));
	}

	function update(id: string, patch: Partial<Step>) {
		steps = steps.map((step) => (step.id === id ? { ...step, ...patch } : step));
	}

	/** A fake agent: the text comes a few words at a time, and the steps start and end. */
	function run() {
		for (const timer of timers) clearTimeout(timer);
		timers = [];
		streaming = true;
		text = '';
		steps = [{ id: 'think', kind: 'thinking', status: 'running', label: 'Planning the answer' }];

		const words = THOUGHT.split(' ');
		words.forEach((word, index) => {
			later(index * 45, () => (text += (index ? ' ' : '') + word));
		});
		const end = words.length * 45;

		later(600, () => {
			update('think', { status: 'done', duration: 600 });
			steps.push({ id: 'search', kind: 'search', status: 'running', label: 'Searching the web' });
		});
		later(1900, () => {
			update('search', {
				status: 'done',
				label: 'Searched the web',
				duration: 1300,
				sources: [
					{ title: 'Lisbon weekend forecast', url: 'https://example.com/forecast' },
					{ title: 'Rain in Lisbon: what to do', url: 'https://example.com/rain' },
					{ title: 'Alfama walking guide', url: 'https://example.com/alfama' }
				]
			});
			steps.push({ id: 'tool', kind: 'tool', status: 'running', label: 'Calling get_weather' });
		});
		later(3100, () => {
			update('tool', {
				status: 'done',
				label: 'Called get_weather',
				duration: 1200,
				input: JSON.stringify({ city: 'Lisbon', days: ['Sat', 'Sun'] }, null, 2),
				output: JSON.stringify(
					{ Sat: { rain: 0.1, high: 22 }, Sun: { rain: 0.6, high: 19 } },
					null,
					2
				)
			});
			steps.push({ id: 'read', kind: 'read', status: 'running', label: 'Reading museum hours' });
		});
		later(4300, () => {
			update('read', {
				status: 'error',
				label: 'Could not read museum hours',
				duration: 1200,
				error: 'The page did not answer in time.'
			});
		});
		later(Math.max(end, 4500) + 300, () => (streaming = false));
	}

	function retry(id: string) {
		update(id, { status: 'running', label: 'Reading museum hours', error: undefined });
		later(1200, () => update(id, { status: 'done', label: 'Read museum hours', duration: 1200 }));
	}

	function copy(value: string) {
		void navigator.clipboard?.writeText(value);
	}

	onMount(() => {
		run();
		return () => {
			for (const timer of timers) clearTimeout(timer);
		};
	});
</script>

<!-- The sources are external pages. -->
<!-- eslint-disable svelte/no-navigation-without-resolve -->
<div class="reasoning-hero flex w-full max-w-lg flex-col items-start gap-4">
	<Reasoning.Root
		{streaming}
		autoOpen
		autoCollapse
		collapseDelay={2500}
		class="w-full text-sm text-neutral-900 dark:text-white"
	>
		<Reasoning.Trigger
			class="group flex items-center gap-1.5 py-1 text-neutral-500 outline-none transition-[color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 hover:text-neutral-900 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:text-neutral-400 dark:hover:text-white dark:data-focus-visible:outline-white"
		>
			{#snippet children({ streaming, label })}
				<Shimmer.Text>{streaming ? (label ?? 'Thinking') : 'Thought for'}</Shimmer.Text>
				<Shimmer.Elapsed class="tabular-nums" />
				<ChevronDown
					class="size-4 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none group-data-open:rotate-180"
				/>
			{/snippet}
		</Reasoning.Trigger>

		<Reasoning.Content
			class="relative mt-2 max-h-80 overflow-y-auto border-l-2 border-neutral-200 pl-4 outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-neutral-900 dark:border-neutral-800 dark:focus-visible:outline-white"
		>
			<p class="leading-6 text-neutral-600 dark:text-neutral-300">{text}</p>

			<Reasoning.Steps aria-label="Steps" class="mt-3 flex flex-col">
				{#each steps as step (step.id)}
					{@const Icon = ICONS[step.kind]}
					<Reasoning.Step
						kind={step.kind}
						status={step.status}
						label={step.label}
						duration={step.duration}
						onRetry={() => retry(step.id)}
						class="reasoning-step relative py-1.5 pl-7"
					>
						<span class="reasoning-icon absolute top-1.5 left-0 grid size-5 place-items-center">
							{#if step.status === 'running'}
								<LoaderCircle class="size-3.5 animate-spin motion-reduce:animate-none" />
							{:else if step.status === 'error'}
								<CircleAlert class="size-3.5" />
							{:else}
								<Icon class="size-3.5" />
							{/if}
						</span>
						<div class="flex items-center gap-2">
							{#if step.sources || step.input || step.error}
								<Reasoning.StepTrigger
									class="group flex items-center gap-1 text-left outline-none transition-[color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
								>
									<Reasoning.StepLabel />
									<ChevronDown class="size-3.5 text-neutral-400 group-data-open:rotate-180" />
								</Reasoning.StepTrigger>
							{:else}
								<Reasoning.StepLabel />
							{/if}
							{#if step.status === 'done' && step.duration}
								<span class="text-xs text-neutral-500 tabular-nums dark:text-neutral-400">
									{(step.duration / 1000).toFixed(1)}s
								</span>
							{/if}
							{#if step.status === 'done'}
								<Check class="size-3.5 text-neutral-400" />
							{/if}
							<Reasoning.StepRetry
								class="ml-auto flex items-center gap-1 border border-neutral-300 px-2 py-0.5 text-xs transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-100 data-pressed:bg-neutral-200 dark:border-neutral-700 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700"
							>
								<RotateCcw class="size-3" /> Retry
							</Reasoning.StepRetry>
						</div>

						<Reasoning.StepContent class="mt-2 flex flex-col gap-2">
							{#if step.error}
								<p class="text-xs text-red-600 dark:text-red-400">{step.error}</p>
							{/if}
							{#if step.sources}
								<Reasoning.Sources sources={step.sources}>
									<Reasoning.SourcesTrigger
										class="flex items-center gap-1.5 text-xs text-neutral-500 outline-none transition-[color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 hover:text-neutral-900 data-focus-visible:outline-solid data-focus-visible:outline-2 dark:text-neutral-400 dark:hover:text-white"
									>
										{#snippet children({ sources, count })}
											<span class="flex -space-x-1">
												{#each sources as source (source.url)}
													<span
														class="grid size-4 place-items-center rounded-full border border-white bg-neutral-200 text-[9px] font-medium dark:border-neutral-900 dark:bg-neutral-700"
														aria-hidden="true"
													>
														{source.title[0]}
													</span>
												{/each}
											</span>
											{count} sources
										{/snippet}
									</Reasoning.SourcesTrigger>
									<Reasoning.SourcesContent class="mt-1">
										{#snippet children({ sources })}
											<ul class="flex flex-col gap-1 text-xs">
												{#each sources as source (source.url)}
													<li>
														<a
															href={source.url}
															class="text-neutral-600 underline underline-offset-2 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
														>
															{source.title}
														</a>
													</li>
												{/each}
											</ul>
										{/snippet}
									</Reasoning.SourcesContent>
								</Reasoning.Sources>
							{/if}
							{#if step.input !== undefined}
								{#each [{ part: Reasoning.StepInput, name: 'Input', value: step.input }, { part: Reasoning.StepOutput, name: 'Output', value: step.output ?? '' }] as block (block.name)}
									<block.part
										value={block.value}
										onCopy={copy}
										class="border border-neutral-200 dark:border-neutral-800"
									>
										<div class="flex items-center justify-between px-2 py-1 text-xs">
											<Reasoning.StepTrigger
												class="group flex items-center gap-1 outline-none transition-[color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 data-focus-visible:outline-solid data-focus-visible:outline-2"
											>
												{block.name}
												<ChevronDown class="size-3 group-data-open:rotate-180" />
											</Reasoning.StepTrigger>
											<Reasoning.StepCopy
												aria-label={`Copy the ${block.name.toLowerCase()}`}
												class="text-neutral-500 transition-[color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white"
											>
												<Copy class="size-3" />
											</Reasoning.StepCopy>
										</div>
										<Reasoning.StepContent>
											<pre
												class="overflow-x-auto border-t border-neutral-200 px-2 py-1 text-xs dark:border-neutral-800">{block.value}</pre>
										</Reasoning.StepContent>
									</block.part>
								{/each}
							{/if}
						</Reasoning.StepContent>
					</Reasoning.Step>
				{/each}
			</Reasoning.Steps>

			<Reasoning.JumpToLatest
				class="sticky bottom-2 left-full flex items-center gap-1 border border-neutral-300 bg-white px-2 py-1 text-xs shadow-sm transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700"
			>
				<ArrowDown class="size-3" /> Jump to latest
			</Reasoning.JumpToLatest>
		</Reasoning.Content>
	</Reasoning.Root>

	<Button.Root
		onclick={run}
		disabled={streaming}
		class="border border-neutral-300 px-3 py-1 text-sm text-neutral-900 transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-disabled:opacity-50 dark:border-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700"
	>
		Run again
	</Button.Root>
</div>

<style>
	/* The sweep of the status line and of the running step. */
	:global(.reasoning-hero [data-shimmer-text]) {
		--shimmer-base: var(--color-neutral-500);
		--shimmer-shine: var(--color-neutral-900);
	}

	:global(.dark .reasoning-hero [data-shimmer-text]) {
		--shimmer-base: var(--color-neutral-400);
		--shimmer-shine: var(--color-white);
	}

	:global(.reasoning-hero [data-shimmer-text][data-active]:not([data-reduced-motion])) {
		background: linear-gradient(
				90deg,
				var(--shimmer-base) 40%,
				var(--shimmer-shine) 50%,
				var(--shimmer-base) 60%
			)
			100% 0 / 300% 100%;
		background-clip: text;
		color: transparent;
		animation: reasoning-sweep var(--shimmer-duration, 2000ms) linear infinite;
	}

	/* The rail of the timeline, from one icon to the next. */
	:global(.reasoning-hero .reasoning-step:not(:last-child)::before) {
		content: '';
		position: absolute;
		top: 1.625rem;
		bottom: -0.125rem;
		left: 0.6rem;
		width: 1px;
		background: var(--color-neutral-200);
	}

	:global(.dark .reasoning-hero .reasoning-step:not(:last-child)::before) {
		background: var(--color-neutral-800);
	}

	:global(.reasoning-hero .reasoning-step[data-status='error'] .reasoning-icon) {
		color: var(--color-red-600);
	}

	:global(.reasoning-hero .reasoning-step[data-status='pending']) {
		opacity: 0.5;
	}

	@keyframes reasoning-sweep {
		to {
			background-position: 0 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.reasoning-hero [data-shimmer-text]) {
			animation: none;
		}
	}
</style>
