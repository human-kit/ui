<script lang="ts" module>
	import type { ReasoningSource, ReasoningStepStatus } from '../types.js';

	export type TestStep = {
		id: string;
		kind?: string;
		status?: ReasoningStepStatus;
		label: string;
		duration?: number;
		detail?: string;
		input?: string;
		output?: string;
		sources?: ReasoningSource[];
	};
</script>

<script lang="ts">
	import { Popover } from '../../popover/index.js';
	import { Shimmer } from '../../shimmer/index.js';
	import { Reasoning } from '../index.js';

	let {
		open = $bindable(),
		defaultOpen = undefined,
		controlledOpen = undefined,
		onOpenChange = undefined,
		streaming = false,
		autoOpen = undefined,
		autoCollapse = undefined,
		collapseDelay = undefined,
		text = '',
		steps = [],
		sources = undefined,
		onRetry = undefined,
		onCopy = undefined,
		onAtBottomChange = undefined,
		threshold = undefined,
		contentStyle = undefined,
		popover = false,
		mounted = true
	}: {
		open?: boolean;
		defaultOpen?: boolean;
		controlledOpen?: boolean;
		onOpenChange?: (open: boolean) => void;
		streaming?: boolean;
		autoOpen?: boolean;
		autoCollapse?: boolean;
		collapseDelay?: number;
		text?: string;
		steps?: TestStep[];
		sources?: ReasoningSource[];
		onRetry?: (id: string) => void;
		onCopy?: (value: string) => void;
		onAtBottomChange?: (atBottom: boolean) => void;
		threshold?: number;
		contentStyle?: string;
		/** A popover under the text. */
		popover?: boolean;
		mounted?: boolean;
	} = $props();
</script>

{#if mounted}
	<Reasoning.Root
		bind:open
		{defaultOpen}
		{controlledOpen}
		{onOpenChange}
		{streaming}
		{autoOpen}
		{autoCollapse}
		{collapseDelay}
		data-testid="root"
	>
		<Reasoning.Trigger data-testid="trigger">
			{#snippet children({ streaming, label })}
				<Shimmer.Text data-testid="status-text">
					{streaming ? (label ?? 'Thinking') : 'Thought for'}
				</Shimmer.Text>
				<Shimmer.Elapsed data-testid="elapsed" />
			{/snippet}
		</Reasoning.Trigger>
		<Reasoning.Content data-testid="content" style={contentStyle} {threshold} {onAtBottomChange}>
			<p data-testid="text" style="white-space: pre-line; margin: 0">{text}</p>
			{#if popover}
				<Popover.Root>
					<Popover.Trigger data-testid="popover-trigger">About</Popover.Trigger>
					<Popover.Content data-testid="popover" aria-label="About">
						About this text
					</Popover.Content>
				</Popover.Root>
			{/if}
			<Reasoning.Steps data-testid="steps" aria-label="Steps">
				{#each steps as step (step.id)}
					<Reasoning.Step
						kind={step.kind}
						status={step.status}
						label={step.label}
						duration={step.duration}
						onRetry={() => onRetry?.(step.id)}
						data-testid={`step-${step.id}`}
					>
						{#if step.detail || step.input || step.output}
							<Reasoning.StepTrigger data-testid={`step-trigger-${step.id}`}>
								<Reasoning.StepLabel data-testid={`step-label-${step.id}`} />
							</Reasoning.StepTrigger>
						{:else}
							<Reasoning.StepLabel data-testid={`step-label-${step.id}`} />
						{/if}
						<Reasoning.StepRetry data-testid={`step-retry-${step.id}`}>Retry</Reasoning.StepRetry>
						<Reasoning.StepContent data-testid={`step-content-${step.id}`}>
							{#if step.detail}<p>{step.detail}</p>{/if}
							{#if step.input !== undefined}
								<Reasoning.StepInput value={step.input} {onCopy} data-testid={`input-${step.id}`}>
									<Reasoning.StepTrigger data-testid={`input-trigger-${step.id}`}>
										Input
									</Reasoning.StepTrigger>
									<Reasoning.StepCopy data-testid={`input-copy-${step.id}`}>
										Copy
									</Reasoning.StepCopy>
									<Reasoning.StepContent data-testid={`input-content-${step.id}`}>
										<pre>{step.input}</pre>
									</Reasoning.StepContent>
								</Reasoning.StepInput>
							{/if}
							{#if step.output !== undefined}
								<Reasoning.StepOutput
									value={step.output}
									{onCopy}
									data-testid={`output-${step.id}`}
								>
									<Reasoning.StepTrigger data-testid={`output-trigger-${step.id}`}>
										Output
									</Reasoning.StepTrigger>
									<Reasoning.StepCopy data-testid={`output-copy-${step.id}`}>
										Copy
									</Reasoning.StepCopy>
									<Reasoning.StepContent data-testid={`output-content-${step.id}`}>
										<pre>{step.output}</pre>
									</Reasoning.StepContent>
								</Reasoning.StepOutput>
							{/if}
						</Reasoning.StepContent>
					</Reasoning.Step>
				{/each}
			</Reasoning.Steps>
			<Reasoning.JumpToLatest data-testid="jump">Jump to latest</Reasoning.JumpToLatest>
		</Reasoning.Content>
		{#if sources}
			<Reasoning.Sources {sources} data-testid="sources">
				<Reasoning.SourcesTrigger data-testid="sources-trigger">
					{#snippet children({ count })}{count} sources{/snippet}
				</Reasoning.SourcesTrigger>
				<Reasoning.SourcesContent data-testid="sources-content">
					{#snippet children({ sources })}
						<ul>
							{#each sources as source (source.url)}
								<!-- The sources are external pages. -->
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
								<li><a href={source.url}>{source.title}</a></li>
							{/each}
						</ul>
					{/snippet}
				</Reasoning.SourcesContent>
			</Reasoning.Sources>
		{/if}
	</Reasoning.Root>
{/if}
